"""Unit tests for DRACO10101 backend_monitor.py."""

from __future__ import annotations

import json
import pathlib
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

import backend_monitor


class _MockLocalHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/api/health":
            body = json.dumps(
                {
                    "status": "ok",
                    "version": "1.0.0",
                    "audit_chain_ok": True,
                    "audit_entries": 4,
                    "auth_seen": self.headers.get("Authorization", ""),
                }
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/redirect":
            self.send_response(302)
            self.send_header("Location", "http://127.0.0.1:8000/api/health")
            self.end_headers()
        else:
            self.send_response(404)
            self.end_headers()


class BackendMonitorTests(unittest.TestCase):
    def _write_json(self, tmp: str, name: str, data: object) -> str:
        path = pathlib.Path(tmp) / name
        path.write_text(json.dumps(data), encoding="utf-8")
        return str(path)

    def _run(self, tmp: str, *args: str) -> tuple[int, str]:
        log_path = pathlib.Path(tmp) / "monitor.log"
        # Reset handlers so each test logs into its own temp file cleanly.
        logger = backend_monitor.logging.getLogger("draco_backend_monitor")
        for handler in list(logger.handlers):
            handler.close()
            logger.removeHandler(handler)
        code = backend_monitor.main(["--log-file", str(log_path), *args])
        for handler in list(logger.handlers):
            handler.close()
            logger.removeHandler(handler)
        log_text = log_path.read_text(encoding="utf-8") if log_path.exists() else ""
        return code, log_text

    def test_score_ok_and_alert_dot_path(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ok_file = self._write_json(tmp, "ok.json", {"risk_score": 32})
            alert_file = self._write_json(
                tmp,
                "evidence.json",
                {"evidence": {"risk_summary": {"risk_score": 78}}},
            )
            code_ok, _ = self._run(tmp, "--file", ok_file, "--threshold", "70")
            code_alert, _ = self._run(
                tmp,
                "--file",
                alert_file,
                "--score-key",
                "evidence.risk_summary.risk_score",
                "--threshold",
                "70",
            )
            self.assertEqual(code_ok, 0)
            self.assertEqual(code_alert, 1)

    def test_rejects_boolean_nan_and_infinity(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            for name, value in [("b.json", True), ("n.json", "NaN"), ("i.json", "Infinity")]:
                path = self._write_json(tmp, name, {"risk_score": value})
                code, _ = self._run(tmp, "--file", path)
                self.assertEqual(code, 2, msg=f"Expected ERROR for {value!r}")

    def test_rejects_non_loopback_and_credentials(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            for url in (
                "https://example.com/status",
                "http://127.0.0.1.evil.com/api/health",
                "http://user:pass@127.0.0.1:8000/api/health",
                "file:///etc/passwd",
            ):
                code, _ = self._run(tmp, "--url", url)
                self.assertEqual(code, 2, msg=f"Expected ERROR for {url}")

    def test_health_file_ok_and_broken_chain_alert(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ok_health = self._write_json(
                tmp, "hok.json", {"status": "ok", "audit_chain_ok": True, "audit_entries": 5}
            )
            bad_health = self._write_json(
                tmp, "hbad.json", {"status": "ok", "audit_chain_ok": False, "audit_entries": 5}
            )
            self.assertEqual(self._run(tmp, "--file", ok_health, "--health")[0], 0)
            self.assertEqual(self._run(tmp, "--file", bad_health, "--health")[0], 1)

    def test_missing_file_and_invalid_bounds(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ok_file = self._write_json(tmp, "ok.json", {"risk_score": 10})
            self.assertEqual(self._run(tmp, "--file", str(pathlib.Path(tmp) / "missing.json"))[0], 2)
            self.assertEqual(self._run(tmp, "--file", ok_file, "--threshold", "101")[0], 2)
            self.assertEqual(self._run(tmp, "--file", ok_file, "--threshold", "-1")[0], 2)
            self.assertEqual(self._run(tmp, "--file", ok_file, "--timeout", "0")[0], 2)
            self.assertEqual(self._run(tmp, "--file", ok_file, "--timeout", "301")[0], 2)

    def test_error_log_omits_raw_payload(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            secret_file = self._write_json(
                tmp, "no_score.json", {"other": "TOP_SECRET_VALUE_99999"}
            )
            code, log_text = self._run(tmp, "--file", secret_file)
            self.assertEqual(code, 2)
            self.assertNotIn("TOP_SECRET_VALUE_99999", log_text)

    def test_loopback_http_health_and_redirect_block(self) -> None:
        server = HTTPServer(("127.0.0.1", 0), _MockLocalHandler)
        port = server.server_port
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                with mock.patch.dict("os.environ", {"DRACO_API_TOKEN": "tok-test"}):
                    code, log_text = self._run(
                        tmp, "--url", f"http://127.0.0.1:{port}/api/health", "--health"
                    )
                    self.assertEqual(code, 0, msg=log_text)
                    self.assertNotIn("tok-test", log_text)

                    redir_code, _ = self._run(
                        tmp, "--url", f"http://127.0.0.1:{port}/redirect", "--health"
                    )
                    self.assertEqual(redir_code, 2)
        finally:
            server.shutdown()
            server.server_close()

    def test_rotating_file_handler_configured(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            log_path = pathlib.Path(tmp) / "rot.log"
            logger = backend_monitor.logging.getLogger("draco_backend_monitor")
            for handler in list(logger.handlers):
                handler.close()
                logger.removeHandler(handler)
            backend_monitor.configure_logger(str(log_path))
            rotating = [
                h
                for h in logger.handlers
                if isinstance(h, backend_monitor.RotatingFileHandler)
            ]
            self.assertEqual(len(rotating), 1)
            self.assertEqual(rotating[0].maxBytes, 1_048_576)
            self.assertEqual(rotating[0].backupCount, 3)
            for handler in list(logger.handlers):
                handler.close()
                logger.removeHandler(handler)


if __name__ == "__main__":
    unittest.main()
