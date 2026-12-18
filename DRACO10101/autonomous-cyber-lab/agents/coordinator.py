from __future__ import annotations

import argparse
import json
import uuid
from pathlib import Path
from typing import Any

from agents.asset_inventory import AssetInventoryAgent
from agents.configuration_audit import ConfigurationAuditAgent
from agents.local_llm import LocalLlamaClient
from agents.log_analyzer import LogAnalysisAgent
from agents.report_generator import ReportGeneratorAgent
from agents.risk_analyzer import RiskAnalysisAgent
from agents.scope_controller import ScopeController
from agents.vulnerability_intel import VulnerabilityIntelAgent
from database.db import KnowledgeBase, utc_now


class SecurityCoordinator:
    """Coordinates specialised defensive agents behind Scope & Human Approval gates."""

    def __init__(self, base_dir: Path) -> None:
        self.base_dir = Path(base_dir).resolve()
        self.settings = json.loads((self.base_dir / "config" / "settings.json").read_text(encoding="utf-8"))
        self.policy = json.loads((self.base_dir / "config" / "security_policy.json").read_text(encoding="utf-8"))
        self.kb = KnowledgeBase(
            self.base_dir / self.settings["database_path"],
            schema_path=self.base_dir / "database" / "schema.sql",
        )
        self.kb.seed_scopes_from_policy(self.policy.get("approved_scopes", []))
        self.reports_dir = self.base_dir / self.settings["reports_dir"]
        self.evidence_dir = self.base_dir / self.settings.get("evidence_dir", "evidence")

        self.scope_controller = ScopeController(self.policy)
        self.asset_agent = AssetInventoryAgent(self.kb)
        self.log_agent = LogAnalysisAgent()
        self.vuln_agent = VulnerabilityIntelAgent()
        self.config_agent = ConfigurationAuditAgent()
        self.risk_agent = RiskAnalysisAgent()
        self.report_agent = ReportGeneratorAgent()
        self.llm_client = LocalLlamaClient.from_settings(self.settings)

    def run_assessment(
        self,
        target: str,
        mode: str = "OFFLINE",
        log_text: str = "",
        config_text: str = "",
        packages: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        assessment_id = f"asm-{uuid.uuid4().hex[:10]}"
        created_at = utc_now()
        clean_mode = (mode or "OFFLINE").strip().upper()

        scope_rule = self.kb.get_scope_by_target(target)
        decision = self.scope_controller.evaluate(target, clean_mode, scope_rule)

        if not decision.allowed:
            blocked = {
                "id": assessment_id,
                "target": decision.target or target,
                "mode": decision.mode,
                "authorization_ref": decision.authorization_ref,
                "status": "blocked_by_scope",
                "risk_score": 0,
                "risk_tier": "Low",
                "summary": decision.reason,
                "created_at": created_at,
            }
            self.kb.save_assessment(blocked, [], [])
            self.kb.append_audit(
                actor="Scope Controller",
                action="SCOPE_CHECK",
                outcome="DENIED",
                target=target,
                details={"assessment_id": assessment_id, "mode": decision.mode, "reason": decision.reason},
            )
            return self.kb.get_assessment(assessment_id) or blocked

        self.kb.append_audit(
            actor="Scope Controller",
            action="SCOPE_CHECK",
            outcome="ALLOWED",
            target=decision.target,
            details={"assessment_id": assessment_id, "mode": decision.mode, "auth_ref": decision.authorization_ref},
        )

        asset = self.asset_agent.inspect_target(decision.target)
        combined_packages = list(asset["packages"]) if asset else []
        if packages:
            combined_packages.extend(packages)

        findings: list[dict[str, Any]] = []
        findings.extend(self.log_agent.analyze(log_text, max_lines=int(self.settings.get("max_log_lines", 10000))))
        findings.extend(self.vuln_agent.match_packages(combined_packages))
        findings.extend(self.config_agent.audit(config_text))

        risk = self.risk_agent.evaluate(findings)
        recommendations = self.risk_agent.build_recommendations(risk["prioritised_findings"])

        summary = (
            f"Completed defensive assessment in {decision.mode} mode under {decision.authorization_ref}. "
            f"Found {len(findings)} issue(s) (Risk {risk['risk_score']}/100, {risk['risk_tier']}); "
            f"{len(recommendations)} recommendation(s) queued for explicit human approval."
        )
        assessment = {
            "id": assessment_id,
            "target": decision.target,
            "mode": decision.mode,
            "authorization_ref": decision.authorization_ref,
            "status": "awaiting_approval" if recommendations else "completed",
            "risk_score": risk["risk_score"],
            "risk_tier": risk["risk_tier"],
            "summary": summary,
            "created_at": created_at,
        }
        self.kb.save_assessment(assessment, risk["prioritised_findings"], recommendations)
        self.kb.append_audit(
            actor="Security Coordinator",
            action="ASSESSMENT_COMPLETE",
            outcome="OK",
            target=decision.target,
            details={
                "assessment_id": assessment_id,
                "finding_count": len(findings),
                "recommendation_count": len(recommendations),
                "risk_score": risk["risk_score"],
            },
        )
        return self.kb.get_assessment(assessment_id) or assessment

    def approve_or_reject(
        self,
        recommendation_id: str,
        decision: str,
        reviewer: str = "DRACO10101",
        note: str = "",
    ) -> dict[str, Any] | None:
        updated = self.kb.decide_recommendation(recommendation_id, decision, reviewer, note)
        if updated:
            self.kb.append_audit(
                actor=updated["reviewer"],
                action="HUMAN_APPROVAL_GATE",
                outcome=decision.upper(),
                target=recommendation_id,
                details={"assessment_id": updated["assessment_id"], "note": updated["review_note"]},
            )
        return updated

    def _collect_evidence_context(
        self, assessment_id: str
    ) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any]] | None:
        record = self.kb.get_assessment(assessment_id)
        if not record:
            return None
        rec_ids = [str(r["id"]) for r in record.get("recommendations", [])]
        audit_logs = self.kb.list_audit_for_assessment(assessment_id, rec_ids)
        ok, count, msg = self.kb.verify_audit_chain()
        chain_info = {
            "verified": ok,
            "total_entries": count,
            "head_hash": self.kb.latest_audit_hash(),
            "message": msg,
        }
        return record, audit_logs, chain_info

    def render_assessment_evidence(self, assessment_id: str) -> str | None:
        ctx = self._collect_evidence_context(assessment_id)
        if not ctx:
            return None
        record, audit_logs, chain_info = ctx
        return self.report_agent.render_json_evidence(record, audit_logs, chain_info)

    def write_assessment_evidence(self, assessment_id: str) -> Path | None:
        ctx = self._collect_evidence_context(assessment_id)
        if not ctx:
            return None
        record, audit_logs, chain_info = ctx
        return self.report_agent.write_evidence(record, self.evidence_dir, audit_logs, chain_info)

    def summarize_with_local_llm(
        self, assessment_id: str, force_enable: bool = False
    ) -> dict[str, Any]:
        record = self.kb.get_assessment(assessment_id)
        if not record:
            return {"ok": False, "status_code": 404, "detail": "Assessment not found.", "brief": ""}
        if not self.llm_client.enabled and not force_enable:
            return {
                "ok": False,
                "status_code": 503,
                "detail": "Local llama.cpp is disabled in config/settings.json. Set ai_integration.enabled=true or pass --local-llm in draco_cli.py.",
                "brief": "",
            }
        try:
            brief = self.llm_client.draft_defensive_brief(record)
            self.kb.append_audit(
                actor="Local LLM (llama.cpp)",
                action="LOCAL_LLM_BRIEF",
                outcome="OK",
                target=record["target"],
                details={"assessment_id": assessment_id, "model": self.llm_client.model},
            )
            return {
                "ok": True,
                "status_code": 200,
                "provider": "llama.cpp",
                "model": self.llm_client.model,
                "brief": brief,
                "detail": "Generated locally via llama-server on loopback.",
            }
        except Exception as exc:
            self.kb.append_audit(
                actor="Local LLM (llama.cpp)",
                action="LOCAL_LLM_BRIEF",
                outcome="OFFLINE",
                target=record["target"],
                details={"assessment_id": assessment_id, "error": exc.__class__.__name__},
            )
            return {
                "ok": False,
                "status_code": 503,
                "provider": "llama.cpp",
                "model": self.llm_client.model,
                "brief": "",
                "detail": f"Could not reach local llama-server at {self.llm_client.base_url} ({exc.__class__.__name__}). Deterministic findings remain available.",
            }

    def chat_with_local_llm(
        self,
        messages: list[dict[str, str]],
        log_context: str = "",
        assessment_id: str = "",
        force_enable: bool = False,
    ) -> dict[str, Any]:
        record: dict[str, Any] | None = None
        clean_id = str(assessment_id or "").strip()
        if clean_id:
            record = self.kb.get_assessment(clean_id)
            if not record:
                return {"ok": False, "status_code": 404, "detail": "Assessment not found.", "reply": ""}
        if not self.llm_client.enabled and not force_enable:
            return {
                "ok": False,
                "status_code": 503,
                "detail": "Local llama.cpp is disabled in config/settings.json. Set ai_integration.enabled=true to enable chat through the local backend.",
                "reply": "",
            }
        try:
            reply = self.llm_client.chat_triage(messages, log_context=log_context, assessment=record)
            self.kb.append_audit(
                actor="Local LLM (llama.cpp)",
                action="LOCAL_LLM_CHAT",
                outcome="OK",
                target=record["target"] if record else "log-triage",
                details={
                    "assessment_id": clean_id,
                    "message_count": min(len(messages), 12),
                    "has_log_context": bool(str(log_context or "").strip()),
                    "model": self.llm_client.model,
                },
            )
            return {
                "ok": True,
                "status_code": 200,
                "provider": "llama.cpp",
                "model": self.llm_client.model,
                "reply": reply,
                "detail": "Generated locally via llama-server on loopback.",
            }
        except ValueError as exc:
            return {
                "ok": False,
                "status_code": 400,
                "provider": "llama.cpp",
                "model": self.llm_client.model,
                "reply": "",
                "detail": str(exc),
            }
        except Exception as exc:
            self.kb.append_audit(
                actor="Local LLM (llama.cpp)",
                action="LOCAL_LLM_CHAT",
                outcome="OFFLINE",
                target=record["target"] if record else "log-triage",
                details={"assessment_id": clean_id, "error": exc.__class__.__name__},
            )
            return {
                "ok": False,
                "status_code": 503,
                "provider": "llama.cpp",
                "model": self.llm_client.model,
                "reply": "",
                "detail": f"Could not reach local llama-server at {self.llm_client.base_url} ({exc.__class__.__name__}).",
            }


def main() -> None:
    parser = argparse.ArgumentParser(description="DRACO10101 Core v1.0 offline CLI runner")
    parser.add_argument("--target", required=True, help="Approved target name from security_policy.json")
    parser.add_argument("--mode", default="OFFLINE", choices=["OFFLINE", "RESEARCH", "DEFENCE", "LAB"])
    parser.add_argument("--log-file", help="Optional local log file to analyse")
    parser.add_argument("--config-file", help="Optional local config file to audit")
    parser.add_argument("--export-md", action="store_true", help="Write Markdown report into reports/")
    parser.add_argument("--export-json", action="store_true", help="Write formatted JSON evidence into evidence/")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    coord = SecurityCoordinator(root)
    log_text = Path(args.log_file).read_text(encoding="utf-8", errors="replace") if args.log_file else ""
    cfg_text = Path(args.config_file).read_text(encoding="utf-8", errors="replace") if args.config_file else ""
    result = coord.run_assessment(args.target, mode=args.mode, log_text=log_text, config_text=cfg_text)
    print(json.dumps(result, indent=2))
    if args.export_md:
        ok, count, msg = coord.kb.verify_audit_chain()
        out = coord.report_agent.write_report(result, coord.reports_dir, fmt="md", chain_status=f"{msg} ({count})")
        print(f"Report written to {out}")
    if args.export_json:
        out_json = coord.write_assessment_evidence(result["id"])
        if out_json:
            print(f"JSON evidence written to {out_json}")


if __name__ == "__main__":
    main()
