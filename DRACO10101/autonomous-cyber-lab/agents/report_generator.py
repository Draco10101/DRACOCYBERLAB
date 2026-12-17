from __future__ import annotations

import hashlib
import html
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

EVIDENCE_SCHEMA_VERSION = "draco10101.evidence.v1"
RISK_FORMULA_LABEL = "Critical*30 + High*18 + Medium*10 + Low*4 + Info*1 (capped at 100)"


def _safe_filename(raw_name: str, suffix: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "_", raw_name).strip("._") or "draco-report"
    if not cleaned.endswith(suffix):
        cleaned = f"{cleaned}{suffix}"
    return cleaned


def _confined_path(base_dir: Path, filename: str) -> Path:
    root = Path(base_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    candidate = (root / filename).resolve()
    if candidate == root or os.path.commonpath([str(root), str(candidate)]) != str(root):
        raise ValueError("Resolved report path escapes the configured reports directory.")
    return candidate


class ReportGeneratorAgent:
    """Produces defensive Markdown and HTML-escaped technical reports."""

    def render_markdown(self, assessment: dict[str, Any], chain_status: str = "Verified") -> str:
        lines = [
            f"# DRACO10101 Security Assessment Report — {assessment['target']}",
            "",
            f"- **Assessment ID:** `{assessment['id']}`",
            f"- **Operating Mode:** `{assessment['mode']}`",
            f"- **Authorisation Reference:** `{assessment.get('authorization_ref') or 'N/A'}`",
            f"- **Status:** {assessment['status']}",
            f"- **Risk Score / Tier:** {assessment.get('risk_score', 0)} / 100 ({assessment.get('risk_tier', 'Low')})",
            f"- **Generated (UTC):** {assessment['created_at']}",
            f"- **Audit Trail Integrity:** {chain_status}",
            "",
            "## Executive Summary",
            assessment.get("summary") or "Defensive analysis completed under human-approval governance.",
            "",
            "## Prioritised Findings",
        ]
        findings = assessment.get("findings", [])
        if not findings:
            lines.append("No findings recorded for the supplied inputs.")
        else:
            for idx, f in enumerate(findings, start=1):
                lines.extend(
                    [
                        f"### {idx}. [{f['severity']}] {f['title']}",
                        f"- **Agent:** {f['agent']} | **Category:** {f['category']}",
                        f"- **Detail:** {f['detail']}",
                        f"- **Evidence:** `{f.get('evidence', '')}`",
                        f"- **Recommended Action:** {f.get('remediation', '')}",
                        "",
                    ]
                )

        lines.append("## Human Approval Gate & Defensive Recommendations")
        recs = assessment.get("recommendations", [])
        if not recs:
            lines.append("No state-changing recommendations queued.")
        else:
            for rec in recs:
                reviewer_info = (
                    f" — Reviewed by {rec['reviewer']} ({rec.get('reviewed_at', '')})"
                    if rec.get("reviewer")
                    else " — Awaiting explicit human decision"
                )
                lines.extend(
                    [
                        f"- **[{rec['status']}] {rec['title']}**{reviewer_info}",
                        f"  - Action: {rec['action_steps']}",
                        f"  - Rollback: {rec['rollback_steps']}",
                    ]
                )
        lines.append("")
        return "\n".join(lines)

    def render_html(self, assessment: dict[str, Any], chain_status: str = "Verified") -> str:
        e = html.escape
        findings_rows: list[str] = []
        for f in assessment.get("findings", []):
            findings_rows.append(
                "<tr>"
                f"<td>{e(str(f['severity']))}</td>"
                f"<td>{e(str(f['agent']))}</td>"
                f"<td><strong>{e(str(f['title']))}</strong><br/><small>{e(str(f.get('evidence', '')))}</small></td>"
                f"<td>{e(str(f.get('remediation', '')))}</td>"
                "</tr>"
            )
        recs_rows: list[str] = []
        for rec in assessment.get("recommendations", []):
            recs_rows.append(
                "<li>"
                f"<strong>[{e(str(rec['status']))}]</strong> {e(str(rec['title']))} — "
                f"{e(str(rec['action_steps']))} "
                f"<em>(Rollback: {e(str(rec['rollback_steps']))})</em>"
                "</li>"
            )

        findings_html = "".join(findings_rows) or '<tr><td colspan="4">No findings recorded.</td></tr>'
        recs_html = "".join(recs_rows) or "<li>No recommendations queued.</li>"

        return (
            '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\';" />\n'
            f"<title>DRACO10101 Report — {e(str(assessment['target']))}</title>\n"
            "<style>body{font-family:system-ui,sans-serif;background:#0b0f0d;color:#eef4f0;margin:0;padding:24px;line-height:1.5}"
            "table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #233029;padding:10px;text-align:left;vertical-align:top}"
            "th{background:#121815;color:#34d399}small{color:#9fb0a6}code{font-family:monospace}</style>\n"
            "</head>\n<body>\n"
            f"<h1>DRACO10101 Security Report — {e(str(assessment['target']))}</h1>\n"
            f"<p>ID: <code>{e(str(assessment['id']))}</code> · Mode: <code>{e(str(assessment['mode']))}</code> · "
            f"Auth: <code>{e(str(assessment.get('authorization_ref') or 'N/A'))}</code> · "
            f"Risk: {int(assessment.get('risk_score', 0))}/100 ({e(str(assessment.get('risk_tier', 'Low')))}) · "
            f"Audit Chain: {e(chain_status)}</p>\n"
            f"<p>{e(str(assessment.get('summary', '')))}</p>\n"
            "<h2>Prioritised Findings</h2>\n"
            "<table><thead><tr><th>Severity</th><th>Agent</th><th>Finding</th><th>Remediation</th></tr></thead>"
            f"<tbody>{findings_html}</tbody></table>\n"
            "<h2>Human Approval Gate</h2>\n"
            f"<ul>{recs_html}</ul>\n"
            "</body>\n</html>\n"
        )

    def write_report(
        self,
        assessment: dict[str, Any],
        reports_dir: Path,
        fmt: str = "md",
        chain_status: str = "Verified",
    ) -> Path:
        if fmt == "html":
            filename = _safe_filename(f"report-{assessment['id']}", ".html")
            content = self.render_html(assessment, chain_status=chain_status)
        elif fmt == "md":
            filename = _safe_filename(f"report-{assessment['id']}", ".md")
            content = self.render_markdown(assessment, chain_status=chain_status)
        else:
            raise ValueError("Format must be 'md' or 'html'.")
        dest = _confined_path(reports_dir, filename)
        dest.write_text(content, encoding="utf-8")
        return dest

    def build_evidence_bundle(
        self,
        assessment: dict[str, Any],
        audit_logs: list[dict[str, Any]],
        chain_info: dict[str, Any],
        exported_at: str | None = None,
    ) -> dict[str, Any]:
        findings = list(assessment.get("findings", []))
        recommendations = list(assessment.get("recommendations", []))
        severity_counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0, "Info": 0}
        findings_by_agent = {
            "Log Analysis": 0,
            "Vulnerability Intelligence": 0,
            "Configuration Audit": 0,
        }
        for finding in findings:
            sev = str(finding.get("severity", "Info"))
            if sev in severity_counts:
                severity_counts[sev] += 1
            agent = str(finding.get("agent", "Unknown"))
            findings_by_agent[agent] = findings_by_agent.get(agent, 0) + 1

        recs_by_status = {
            "pending_approval": 0,
            "approved": 0,
            "rejected": 0,
            "deferred": 0,
        }
        for rec in recommendations:
            st = str(rec.get("status", "pending_approval"))
            recs_by_status[st] = recs_by_status.get(st, 0) + 1

        ordered_logs = sorted(audit_logs, key=lambda entry: int(entry.get("seq", 0)))
        evidence = {
            "assessment": {
                "id": assessment["id"],
                "target": assessment["target"],
                "mode": assessment["mode"],
                "authorization_ref": assessment.get("authorization_ref") or "N/A",
                "status": assessment["status"],
                "created_at": assessment["created_at"],
                "summary": assessment.get("summary") or "",
            },
            "risk_summary": {
                "risk_score": int(assessment.get("risk_score", 0)),
                "risk_tier": str(assessment.get("risk_tier", "Low")),
                "max_score": 100,
                "formula": RISK_FORMULA_LABEL,
                "total_findings": len(findings),
                "severity_counts": severity_counts,
                "findings_by_agent": findings_by_agent,
                "recommendations_by_status": recs_by_status,
            },
            "findings": findings,
            "recommendations": recommendations,
            "audit_logs": ordered_logs,
        }
        canonical = json.dumps(evidence, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        payload_digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        stamp = exported_at or datetime.now(timezone.utc).replace(microsecond=0).isoformat()
        return {
            "schema_version": EVIDENCE_SCHEMA_VERSION,
            "framework": "DRACO10101 Multi-Agent Cyber Defence Framework",
            "export_type": "assessment_evidence",
            "exported_at": stamp,
            "integrity": {
                "algorithm": "SHA-256",
                "canonicalization": "json-sort-keys-compact-utf8",
                "payload_digest": payload_digest,
                "audit_chain": {
                    "verified": bool(chain_info.get("verified", False)),
                    "total_entries": int(chain_info.get("total_entries", 0)),
                    "matched_entries": len(ordered_logs),
                    "head_hash": str(chain_info.get("head_hash", "GENESIS")),
                    "message": str(chain_info.get("message", "")),
                },
            },
            "evidence": evidence,
        }

    def render_json_evidence(
        self,
        assessment: dict[str, Any],
        audit_logs: list[dict[str, Any]],
        chain_info: dict[str, Any],
        exported_at: str | None = None,
    ) -> str:
        bundle = self.build_evidence_bundle(
            assessment,
            audit_logs=audit_logs,
            chain_info=chain_info,
            exported_at=exported_at,
        )
        return json.dumps(bundle, indent=2, ensure_ascii=False) + "\n"

    def write_evidence(
        self,
        assessment: dict[str, Any],
        evidence_dir: Path,
        audit_logs: list[dict[str, Any]],
        chain_info: dict[str, Any],
        exported_at: str | None = None,
    ) -> Path:
        filename = _safe_filename(f"draco-evidence-{assessment['id']}", ".json")
        dest = _confined_path(evidence_dir, filename)
        content = self.render_json_evidence(
            assessment,
            audit_logs=audit_logs,
            chain_info=chain_info,
            exported_at=exported_at,
        )
        dest.write_text(content, encoding="utf-8")
        return dest
