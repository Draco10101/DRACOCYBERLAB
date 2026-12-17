from __future__ import annotations

import re
import uuid
from typing import Any

from database.db import utc_now

_CONFIG_RULES: list[dict[str, Any]] = [
    {
        "pattern": re.compile(r"^\s*PermitRootLogin\s+(yes|without-password)\b", re.IGNORECASE),
        "severity": "Critical",
        "title": "SSH permits direct root login",
        "remediation": "Change to 'PermitRootLogin no' after verifying a non-root operator account works.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"^\s*PasswordAuthentication\s+yes\b", re.IGNORECASE),
        "severity": "High",
        "title": "SSH password authentication is enabled",
        "remediation": "Deploy Ed25519 SSH keys first, then set 'PasswordAuthentication no' and keep a backup console session open.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"^\s*ssl_protocols\s+[^\n]*(SSLv2|SSLv3|TLSv1(?:\.0)?(?:\s|$)|TLSv1\.1)", re.IGNORECASE),
        "severity": "High",
        "title": "Deprecated SSL/TLS protocol enabled",
        "remediation": "Restrict ssl_protocols to 'TLSv1.2 TLSv1.3' and reload the web server.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"^\s*server_tokens\s+on\b", re.IGNORECASE),
        "severity": "Low",
        "title": "Web server advertises exact version banner",
        "remediation": "Set 'server_tokens off;' in nginx.conf to reduce passive fingerprinting.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"Access-Control-Allow-Origin\s*[:=]?\s*['\"]?\*['\"]?", re.IGNORECASE),
        "severity": "Medium",
        "title": "Wildcard CORS origin configured",
        "remediation": "Replace '*' with an explicit allowlist of trusted origins.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"^\s*DEBUG\s*[:=]\s*(true|1|yes)\b", re.IGNORECASE),
        "severity": "Medium",
        "title": "Debug mode enabled in configuration",
        "remediation": "Set DEBUG=false for deployed or shared services to avoid exposing stack traces.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"^\s*([A-Z0-9_]*(?:API_KEY|SECRET|PASSWORD|TOKEN)[A-Z0-9_]*)\s*[:=]\s*\S{8,}", re.IGNORECASE),
        "severity": "Critical",
        "title": "Potential hardcoded secret or credential in configuration",
        "remediation": "Move secrets into environment variables outside version control and rotate any exposed value immediately.",
        "redact": True,
    },
    {
        "pattern": re.compile(r"\bSMB1\b|EnableSMB1Protocol\s+(True|1)", re.IGNORECASE),
        "severity": "High",
        "title": "Legacy SMBv1 protocol reference enabled",
        "remediation": "Disable SMBv1 unless strictly required by isolated legacy hardware.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"setAllowUniversalAccessFromFileURLs\s*\(\s*true\s*\)|allowUniversalAccessFromFileURLs\s*=\s*true", re.IGNORECASE),
        "severity": "Critical",
        "title": "Android WebView permits universal access from file URLs",
        "remediation": "Set settings.setAllowUniversalAccessFromFileURLs(false) and serve local assets via WebViewAssetLoader.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"setAllowFileAccessFromFileURLs\s*\(\s*true\s*\)|allowFileAccessFromFileURLs\s*=\s*true", re.IGNORECASE),
        "severity": "High",
        "title": "Android WebView permits cross-file access from file URLs",
        "remediation": "Set settings.setAllowFileAccessFromFileURLs(false).",
        "redact": False,
    },
    {
        "pattern": re.compile(r"setAllow(?:File|Content)Access\s*\(\s*true\s*\)|allow(?:File|Content)Access\s*=\s*true", re.IGNORECASE),
        "severity": "Medium",
        "title": "Android WebView enables file or content URI access",
        "remediation": "Set settings.setAllowFileAccess(false) and settings.setAllowContentAccess(false) unless explicitly required.",
        "redact": False,
    },
    {
        "pattern": re.compile(r"MIXED_CONTENT_ALWAYS_ALLOW|MIXED_CONTENT_COMPATIBILITY_MODE", re.IGNORECASE),
        "severity": "High",
        "title": "Android WebView permits mixed HTTP/HTTPS content",
        "remediation": "Set settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW).",
        "redact": False,
    },
    {
        "pattern": re.compile(r"Content-Security-Policy[^\n]*(?:'unsafe-eval'|script-src[^;\n]*'unsafe-inline')", re.IGNORECASE),
        "severity": "High",
        "title": "Permissive Content-Security-Policy script directive",
        "remediation": "Move scripts into external files and tighten CSP to \"script-src 'self'; object-src 'none'; base-uri 'self';\".",
        "redact": False,
    },
]


class ConfigurationAuditAgent:
    """Checks supplied configuration snippets for common weaknesses and redacts secrets."""

    def audit(self, raw_config: str) -> list[dict[str, Any]]:
        if not raw_config or not raw_config.strip():
            return []

        now = utc_now()
        findings: list[dict[str, Any]] = []
        lines = raw_config.splitlines()[:5000]

        for idx, raw_line in enumerate(lines, start=1):
            stripped = raw_line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            for rule in _CONFIG_RULES:
                match = rule["pattern"].search(raw_line[:1000])
                if not match:
                    continue
                if rule["redact"]:
                    key_name = match.group(1) if match.lastindex else "CREDENTIAL"
                    evidence = f"Line {idx}: {key_name}=[REDACTED]"
                else:
                    evidence = f"Line {idx}: {stripped[:160]}"
                findings.append(
                    {
                        "id": f"fnd-{uuid.uuid4().hex[:10]}",
                        "agent": "Configuration Audit",
                        "category": "Hardening",
                        "severity": rule["severity"],
                        "title": rule["title"],
                        "detail": "Detected defensive hardening gap in supplied configuration text.",
                        "evidence": evidence,
                        "remediation": rule["remediation"],
                        "created_at": now,
                    }
                )
        return findings
