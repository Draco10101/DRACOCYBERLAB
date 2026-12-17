from __future__ import annotations

import uuid
from typing import Any

from database.db import utc_now

SEVERITY_WEIGHTS = {
    "Critical": 30,
    "High": 18,
    "Medium": 10,
    "Low": 4,
    "Info": 1,
}

SEVERITY_RANK = {
    "Critical": 0,
    "High": 1,
    "Medium": 2,
    "Low": 3,
    "Info": 4,
}


class RiskAnalysisAgent:
    """Prioritises findings deterministically and proposes pending-approval recommendations."""

    def evaluate(self, findings: list[dict[str, Any]]) -> dict[str, Any]:
        counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0, "Info": 0}
        raw_score = 0
        for finding in findings:
            sev = str(finding.get("severity", "Low"))
            if sev not in counts:
                sev = "Low"
            counts[sev] += 1
            raw_score += SEVERITY_WEIGHTS[sev]

        score = min(100, raw_score)
        if score >= 65 or counts["Critical"] >= 2:
            tier = "Critical"
        elif score >= 40 or counts["Critical"] == 1:
            tier = "High"
        elif score >= 18:
            tier = "Medium"
        else:
            tier = "Low"

        prioritised = sorted(
            findings,
            key=lambda item: (SEVERITY_RANK.get(str(item.get("severity", "Low")), 4), item.get("title", "")),
        )
        return {
            "risk_score": score,
            "risk_tier": tier,
            "counts": counts,
            "prioritised_findings": prioritised,
        }

    def build_recommendations(self, findings: list[dict[str, Any]]) -> list[dict[str, Any]]:
        now = utc_now()
        recommendations: list[dict[str, Any]] = []
        seen_titles: set[str] = set()
        for finding in findings:
            remediation = str(finding.get("remediation", "")).strip()
            if not remediation:
                continue
            title = f"Remediate: {finding['title']}"
            if title in seen_titles:
                continue
            seen_titles.add(title)
            sev = str(finding.get("severity", "Low"))
            impact = "High — verify maintenance window & backup first" if sev in {"Critical", "High"} else "Low to Moderate"
            recommendations.append(
                {
                    "id": f"rec-{uuid.uuid4().hex[:10]}",
                    "finding_id": finding["id"],
                    "title": title[:160],
                    "action_steps": remediation,
                    "rollback_steps": "Back up the target configuration file or service baseline before editing so the prior state can be restored immediately.",
                    "impact": impact,
                    "status": "pending_approval",
                    "created_at": now,
                }
            )
        return recommendations
