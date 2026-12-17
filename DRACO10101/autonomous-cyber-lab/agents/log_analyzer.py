from __future__ import annotations

import re
import uuid
from typing import Any

from database.db import utc_now

MAX_LOG_LINES = 10000
MAX_LINE_LENGTH = 2000

_RULES: list[dict[str, Any]] = [
    {
        "id": "ssh-failed-auth",
        "pattern": re.compile(r"Failed password for|authentication failure", re.IGNORECASE),
        "severity": "High",
        "burst_threshold": 3,
        "title": "Repeated failed authentication attempts",
        "category": "Authentication",
        "remediation": "Enable key-based SSH authentication, disable password logins, and enforce rate limiting or Fail2ban.",
    },
    {
        "id": "root-login",
        "pattern": re.compile(r"Accepted (password|keyboard-interactive) for root", re.IGNORECASE),
        "severity": "Critical",
        "burst_threshold": 1,
        "title": "Direct root password login observed",
        "category": "Authentication",
        "remediation": "Set PermitRootLogin no in sshd_config and switch to a dedicated non-root user with audited sudo.",
    },
    {
        "id": "encoded-powershell",
        "pattern": re.compile(r"powershell[^\n]{0,80}-(?:enc|encodedcommand)\b", re.IGNORECASE),
        "severity": "High",
        "burst_threshold": 1,
        "title": "Encoded PowerShell invocation in log",
        "category": "Endpoint Activity",
        "remediation": "Verify the script origin against your approved change log and enable PowerShell Script Block Logging.",
    },
    {
        "id": "http-probe",
        "pattern": re.compile(r'"(?:GET|POST|HEAD) /(?:wp-login\.php|xmlrpc\.php|\.env|phpmyadmin|\.git/)', re.IGNORECASE),
        "severity": "Medium",
        "burst_threshold": 1,
        "title": "Web reconnaissance path probing detected",
        "category": "Web & HTTP",
        "remediation": "Ensure dotfiles and admin panels are denied at the reverse proxy and restrict exposure to authorised networks.",
    },
    {
        "id": "http-5xx",
        "pattern": re.compile(r'" 50[0-4] \d+'),
        "severity": "Medium",
        "burst_threshold": 3,
        "title": "Elevated HTTP 5xx server error rate",
        "category": "Availability",
        "remediation": "Inspect application worker logs, upstream timeouts, and available memory headroom.",
    },
    {
        "id": "sudo-denied",
        "pattern": re.compile(r"user NOT in sudoers|3 incorrect password attempts", re.IGNORECASE),
        "severity": "Medium",
        "burst_threshold": 1,
        "title": "Unauthorised or failed privilege escalation attempt",
        "category": "Privilege Management",
        "remediation": "Review sudoers membership and confirm whether the account belongs to an authorised operator.",
    },
    {
        "id": "oom-or-service-stop",
        "pattern": re.compile(r"Out of memory: Killed process|entered failed state|unexpectedly terminated", re.IGNORECASE),
        "severity": "Low",
        "burst_threshold": 1,
        "title": "Service crash or low-memory termination event",
        "category": "Availability",
        "remediation": "Review memory budgets on constrained devices and verify whether a service baseline restore is needed.",
    },
    {
        "id": "draco-guard-indicator",
        "pattern": re.compile(r'"rule"\s*:\s*"indicator_hit"', re.IGNORECASE),
        "severity": "High",
        "burst_threshold": 1,
        "title": "Draco Guard blocked trap path or automated scanner user-agent",
        "category": "Edge Defence",
        "remediation": "Confirm the source IP is not an authorised test host, verify trap paths remain non-routable, and retain the JSON event as evidence.",
    },
    {
        "id": "draco-guard-burst",
        "pattern": re.compile(r'"rule"\s*:\s*"agentic_burst"', re.IGNORECASE),
        "severity": "High",
        "burst_threshold": 1,
        "title": "Draco Guard rate-limited high-velocity or path-sweep burst",
        "category": "Edge Defence",
        "remediation": "Inspect the offending source address, review gateway rate thresholds, and confirm API routes remain bounded behind authentication.",
    },
]


class LogAnalysisAgent:
    """Deterministic, line-by-line defensive log analyser using linear regex rules."""

    def analyze(self, raw_log: str, max_lines: int = MAX_LOG_LINES) -> list[dict[str, Any]]:
        if not raw_log or not raw_log.strip():
            return []

        lines = raw_log.splitlines()[: max(1, min(max_lines, MAX_LOG_LINES))]
        hits: dict[str, list[tuple[int, str]]] = {r["id"]: [] for r in _RULES}

        for idx, raw_line in enumerate(lines, start=1):
            line = raw_line[:MAX_LINE_LENGTH]
            for rule in _RULES:
                if rule["pattern"].search(line):
                    hits[rule["id"]].append((idx, line.strip()))

        now = utc_now()
        findings: list[dict[str, Any]] = []
        for rule in _RULES:
            matched = hits[rule["id"]]
            if not matched:
                continue
            count = len(matched)
            severity = rule["severity"]
            if rule["burst_threshold"] > 1 and count < rule["burst_threshold"]:
                severity = "Low"
            samples = "; ".join(f"L{ln}: {text[:140]}" for ln, text in matched[:3])
            findings.append(
                {
                    "id": f"fnd-{uuid.uuid4().hex[:10]}",
                    "agent": "Log Analysis",
                    "category": rule["category"],
                    "severity": severity,
                    "title": f"{rule['title']} ({count} event{'s' if count != 1 else ''})",
                    "detail": f"Matched {count} log line(s) across {len(lines)} inspected lines.",
                    "evidence": samples,
                    "remediation": rule["remediation"],
                    "created_at": now,
                }
            )
        return findings
