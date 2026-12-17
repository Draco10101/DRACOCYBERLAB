from __future__ import annotations

import ipaddress
import json
import urllib.error
import urllib.request
from typing import Any
from urllib.parse import urlparse

MAX_RESPONSE_BYTES = 131_072
DEFAULT_BASE_URL = "http://127.0.0.1:8080"


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Block HTTP redirects so loopback requests cannot be bounced externally."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[override]
        raise ValueError("Redirects are blocked for local llama.cpp requests.")


def validate_loopback_url(raw_url: str) -> str:
    """Validate that a URL targets only http(s) on a loopback host (no SSRF)."""
    cleaned = str(raw_url or "").strip().rstrip("/")
    if not cleaned:
        raise ValueError("Local llama.cpp URL is required.")
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Only http:// or https:// URLs are allowed for local llama.cpp.")
    if parsed.username or parsed.password:
        raise ValueError("Credentials in the llama.cpp URL are not permitted.")
    host = (parsed.hostname or "").strip().lower()
    if not host:
        raise ValueError("Missing hostname in llama.cpp URL.")
    if host != "localhost":
        try:
            addr = ipaddress.ip_address(host)
        except ValueError as exc:
            raise ValueError(
                "Local llama.cpp URL must point to localhost, 127.0.0.1, or ::1."
            ) from exc
        if not addr.is_loopback:
            raise ValueError(
                "Non-loopback addresses are blocked. Run llama-server on 127.0.0.1 or localhost."
            )
    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError("Invalid port in llama.cpp URL.") from exc
    if port is not None and not (1 <= port <= 65535):
        raise ValueError("Port must be between 1 and 65535.")
    if parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
        raise ValueError("Provide only the server origin (for example http://127.0.0.1:8080).")
    host_fmt = f"[{host}]" if ":" in host else host
    return f"{parsed.scheme}://{host_fmt}:{port}" if port else f"{parsed.scheme}://{host_fmt}"


class LocalLlamaClient:
    """Zero-cost, zero-API-key client for a local llama.cpp llama-server instance."""

    def __init__(
        self,
        base_url: str = DEFAULT_BASE_URL,
        model: str = "local-gguf",
        enabled: bool = False,
        timeout_seconds: float = 25.0,
        max_tokens: int = 512,
    ) -> None:
        self.base_url = validate_loopback_url(base_url)
        self.model = str(model or "local-gguf").strip()[:120] or "local-gguf"
        self.enabled = bool(enabled)
        self.timeout_seconds = max(1.0, min(float(timeout_seconds), 60.0))
        self.max_tokens = max(64, min(int(max_tokens), 1024))
        self._opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({}),
            _NoRedirectHandler(),
        )

    @classmethod
    def from_settings(cls, settings: dict[str, Any]) -> LocalLlamaClient:
        cfg = settings.get("ai_integration", {}) if isinstance(settings, dict) else {}
        return cls(
            base_url=str(cfg.get("base_url") or DEFAULT_BASE_URL),
            model=str(cfg.get("model") or "local-gguf"),
            enabled=bool(cfg.get("enabled", False)),
            timeout_seconds=float(cfg.get("timeout_seconds", 25.0)),
            max_tokens=int(cfg.get("max_tokens", 512)),
        )

    def _request_json(self, path: str, payload: dict[str, Any] | None = None, timeout: float | None = None) -> dict[str, Any]:
        url = f"{self.base_url}{path}"
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        headers = {"Accept": "application/json"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data is not None else "GET")
        with self._opener.open(req, timeout=timeout or self.timeout_seconds) as resp:
            raw = resp.read(MAX_RESPONSE_BYTES + 1)
            if len(raw) > MAX_RESPONSE_BYTES:
                raise ValueError("Response from local llama-server exceeded 128 KB safety limit.")
            text = raw.decode("utf-8", errors="replace").strip()
            return json.loads(text) if text else {}

    def check_health(self) -> dict[str, Any]:
        try:
            body = self._request_json("/health", timeout=min(self.timeout_seconds, 3.0))
            status_val = str(body.get("status", "ok")).lower()
            reachable = status_val in {"ok", "loading model", "ready"}
            detail = (
                "Local llama-server is ready (loading model)."
                if status_val == "loading model"
                else "Local llama-server is reachable on loopback."
            )
            return {
                "provider": "llama.cpp",
                "enabled": self.enabled,
                "reachable": reachable,
                "base_url": self.base_url,
                "model": self.model,
                "detail": detail,
            }
        except (urllib.error.URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError) as exc:
            return {
                "provider": "llama.cpp",
                "enabled": self.enabled,
                "reachable": False,
                "base_url": self.base_url,
                "model": self.model,
                "detail": f"Offline ({exc.__class__.__name__}). Start llama-server locally or continue using the built-in deterministic engine.",
            }

    def draft_defensive_brief(self, assessment: dict[str, Any]) -> str:
        """Draft a concise defensive remediation summary strictly from redacted findings."""
        findings = list(assessment.get("findings", []))[:20]
        compact_findings = [
            {
                "severity": str(f.get("severity", "Info")),
                "agent": str(f.get("agent", "")),
                "category": str(f.get("category", "")),
                "title": str(f.get("title", ""))[:180],
                "remediation": str(f.get("remediation", ""))[:260],
            }
            for f in findings
        ]
        user_payload = {
            "target": str(assessment.get("target", "")),
            "mode": str(assessment.get("mode", "OFFLINE")),
            "status": str(assessment.get("status", "")),
            "risk_score": int(assessment.get("risk_score", 0)),
            "risk_tier": str(assessment.get("risk_tier", "Low")),
            "findings_count": len(assessment.get("findings", [])),
            "findings": compact_findings,
        }
        payload = {
            "model": self.model,
            "temperature": 0.2,
            "max_tokens": self.max_tokens,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are the DRACO10101 defensive documentation assistant. "
                        "Produce a short, prioritized, defensive remediation briefing with rollback reminders "
                        "for authorised administrators. Never generate exploit code or offensive commands. "
                        "Remind the operator that every change requires explicit human approval."
                    ),
                },
                {
                    "role": "user",
                    "content": "Summarize these redacted defensive assessment findings:\n"
                    + json.dumps(user_payload, ensure_ascii=False),
                },
            ],
        }
        resp = self._request_json("/v1/chat/completions", payload=payload)
        choices = resp.get("choices") or []
        if not choices or not isinstance(choices[0], dict):
            raise ValueError("Unexpected response format from local llama-server.")
        message = choices[0].get("message") or {}
        content = str(message.get("content") or "").strip()
        if not content:
            raise ValueError("Local llama-server returned an empty response.")
        return content
