#!/usr/bin/env python3
"""DRACO10101 local backend health and risk-score monitor.

Pure Python standard library (zero subprocess calls, loopback-only HTTP).
Checks either a local JSON endpoint (--url), a local JSON export (--file),
or verifies the DRACO10101 FastAPI /api/health endpoint (--health).

Exit codes:
  0 = OK    (risk score below threshold, or health + audit chain verified)
  1 = ALERT (risk score >= threshold, or audit chain verification failed)
  2 = ERROR (invalid URL/input, timeout, HTTP error, or invalid JSON)
"""

from __future__ import annotations

import argparse
import ipaddress
import json
import logging
import math
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any

MAX_HTTP_BYTES = 131_072
MAX_FILE_BYTES = 5 * 1024 * 1024
MAX_LOG_BYTES = 1_048_576
LOG_BACKUPS = 3


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(
            req.full_url, code, "Redirects are disabled for local monitor safety.", headers, fp
        )


def _is_loopback_host(host: str) -> bool:
    clean = host.strip().lower().strip("[]")
    if clean == "localhost":
        return True
    try:
        return ipaddress.ip_address(clean).is_loopback
    except ValueError:
        return False


def validate_loopback_url(raw: str) -> str:
    url = raw.strip()
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only http:// and https:// loopback URLs are allowed.")
    if parsed.username or parsed.password:
        raise ValueError("Credentials inside URLs are not permitted.")
    if not parsed.hostname or not _is_loopback_host(parsed.hostname):
        raise ValueError(
            "Only loopback hosts (localhost, 127.0.0.1, ::1) are allowed."
        )
    return url


def configure_logger(log_path: str) -> logging.Logger:
    logger = logging.getLogger("draco_backend_monitor")
    logger.setLevel(logging.INFO)
    if logger.handlers:
        return logger
    formatter = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S%z",
    )
    target = Path(log_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    file_handler = RotatingFileHandler(
        target, maxBytes=MAX_LOG_BYTES, backupCount=LOG_BACKUPS, encoding="utf-8"
    )
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)

    stream_handler = logging.StreamHandler(sys.stdout)
    stream_handler.setFormatter(formatter)
    logger.addHandler(stream_handler)
    return logger


def extract_field(payload: Any, field_path: str) -> Any:
    current: Any = payload
    for key in field_path.split("."):
        if isinstance(current, dict):
            if key not in current:
                return None
            current = current[key]
        elif isinstance(current, list) and key.isdigit():
            idx = int(key)
            if idx < 0 or idx >= len(current):
                return None
            current = current[idx]
        else:
            return None
    return current


def parse_finite_number(raw: Any) -> float | None:
    if isinstance(raw, bool) or raw is None:
        return None
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(value):
        return None
    return value


def fetch_local_json(url: str, timeout: int) -> Any:
    safe_url = validate_loopback_url(url)
    headers = {"Accept": "application/json"}
    token = os.environ.get("DRACO_API_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    opener = urllib.request.build_opener(
        urllib.request.ProxyHandler({}), _NoRedirectHandler()
    )
    req = urllib.request.Request(safe_url, headers=headers, method="GET")
    with opener.open(req, timeout=timeout) as resp:
        content_length = resp.headers.get("Content-Length")
        if content_length and int(content_length) > MAX_HTTP_BYTES:
            raise ValueError("Response exceeded the 128 KB safety limit.")
        raw = resp.read(MAX_HTTP_BYTES + 1)
        if len(raw) > MAX_HTTP_BYTES:
            raise ValueError("Response exceeded the 128 KB safety limit.")
    return json.loads(raw.decode("utf-8"))


def read_local_json_file(file_path: str) -> Any:
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"JSON file not found: {path.name}")
    if path.stat().st_size > MAX_FILE_BYTES:
        raise ValueError("JSON file exceeded the 5 MB safety limit.")
    return json.loads(path.read_text(encoding="utf-8"))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Monitor a local DRACO10101 backend endpoint or exported JSON report."
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument(
        "--url",
        help="Loopback HTTP URL returning JSON (e.g. http://127.0.0.1:8000/api/health).",
    )
    source.add_argument(
        "--file",
        help="Path to a local JSON status, evidence, or triage export file.",
    )
    parser.add_argument(
        "--health",
        action="store_true",
        help="Check DRACO10101 /api/health status and audit_chain_ok instead of risk score.",
    )
    parser.add_argument(
        "--score-key",
        default="risk_score",
        help="JSON key or dot-path for risk score (e.g. evidence.risk_summary.risk_score).",
    )
    parser.add_argument(
        "--threshold",
        type=float,
        default=70.0,
        help="Alert threshold; triggers ALERT when score >= threshold (default: 70.0).",
    )
    parser.add_argument(
        "--log-file",
        default="backend_monitor.log",
        help="Rotating log file path (default: backend_monitor.log).",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=15,
        help="HTTP timeout in seconds, 1..300 (default: 15).",
    )
    args = parser.parse_args(argv)

    if not math.isfinite(args.threshold) or args.threshold < 0 or args.threshold > 100:
        sys.stderr.write("Error: --threshold must be a finite number between 0 and 100.\n")
        return 2
    if args.timeout < 1 or args.timeout > 300:
        sys.stderr.write("Error: --timeout must be between 1 and 300 seconds.\n")
        return 2

    logger = configure_logger(args.log_file)
    timestamp = datetime.now(timezone.utc).isoformat()

    try:
        payload = (
            fetch_local_json(args.url, args.timeout)
            if args.url
            else read_local_json_file(args.file)
        )
    except urllib.error.HTTPError as exc:
        logger.error(
            json.dumps(
                {
                    "timestamp": timestamp,
                    "status": "ERROR",
                    "reason": f"HTTP {exc.code}: {exc.reason}",
                }
            )
        )
        return 2
    except (urllib.error.URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError) as exc:
        logger.error(
            json.dumps(
                {
                    "timestamp": timestamp,
                    "status": "ERROR",
                    "reason": f"{exc.__class__.__name__}: {exc}",
                }
            )
        )
        return 2

    if args.health:
        if not isinstance(payload, dict):
            logger.error(
                json.dumps(
                    {
                        "timestamp": timestamp,
                        "status": "ERROR",
                        "reason": "Health response must be a JSON object.",
                    }
                )
            )
            return 2
        healthy = str(payload.get("status", "")).lower() == "ok"
        chain_ok = bool(payload.get("audit_chain_ok", False))
        record = {
            "timestamp": timestamp,
            "mode": "health",
            "server_status": str(payload.get("status", "unknown")),
            "audit_chain_ok": chain_ok,
            "audit_entries": payload.get("audit_entries"),
        }
        if not healthy or not chain_ok:
            record["status"] = "ALERT"
            logger.warning(json.dumps(record))
            return 1
        record["status"] = "OK"
        logger.info(json.dumps(record))
        return 0

    raw_score = extract_field(payload, args.score_key)
    score = parse_finite_number(raw_score)
    if score is None:
        logger.error(
            json.dumps(
                {
                    "timestamp": timestamp,
                    "status": "ERROR",
                    "reason": f"Missing, boolean, or non-finite numeric field '{args.score_key}'.",
                }
            )
        )
        return 2

    record = {
        "timestamp": timestamp,
        "risk_score": score,
        "threshold": args.threshold,
        "score_key": args.score_key,
    }
    if score >= args.threshold:
        record["status"] = "ALERT"
        logger.warning(json.dumps(record))
        return 1

    record["status"] = "OK"
    logger.info(json.dumps(record))
    return 0


if __name__ == "__main__":
    sys.exit(main())
