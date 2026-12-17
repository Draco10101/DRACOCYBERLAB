#!/usr/bin/env python3
"""DRACO10101 Free CLI — 100% free, offline-first, ARTEX-inspired defensive CLI.

Runs on Android Termux, Linux, and Windows using only the Python standard library
and SQLite (no paid APIs, no subscriptions, no Docker, no third-party packages).
Optionally connects to a free local llama.cpp (llama-server) on 127.0.0.1:8080.
"""
from __future__ import annotations

import argparse
import json
import shlex
import sys
from pathlib import Path
from typing import Sequence

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from agents.coordinator import SecurityCoordinator
from app import DracoGuard


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="draco-cli",
        description="DRACO10101 Free CLI (ARTEX-inspired defensive multi-agent engine + optional local llama.cpp)",
    )
    parser.add_argument(
        "--root",
        default=str(BASE_DIR),
        help="Path to the autonomous-cyber-lab workspace directory.",
    )
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("status", help="Show workspace counts, audit chain integrity, and local llama.cpp status.")
    sub.add_parser("free-stack", help="Show the 100%% free local stack and recommended low-RAM llama.cpp models.")
    sub.add_parser("scopes", help="List approved defensive assessment scope rules.")
    sub.add_parser("assets", help="List inventoried local assets.")
    sub.add_parser("list", help="List recent defensive assessments and risk summaries.")
    sub.add_parser("audit", help="Verify and print the latest SHA-256 hash-chained audit entries.")
    sub.add_parser("llm-check", help="Check whether local llama.cpp (llama-server) is reachable on loopback.")

    p_run = sub.add_parser("run", help="Run the multi-agent defensive pipeline on an approved target.")
    p_run.add_argument("--target", required=True, help="Approved target name from security_policy.json.")
    p_run.add_argument("--mode", default="OFFLINE", choices=["OFFLINE", "RESEARCH", "DEFENCE", "LAB"])
    p_run.add_argument("--log-file", help="Optional local log file to inspect.")
    p_run.add_argument("--config-file", help="Optional local configuration file to audit.")
    p_run.add_argument("--export-json", action="store_true", help="Write formatted JSON evidence into evidence/.")
    p_run.add_argument("--export-md", action="store_true", help="Write Markdown report into reports/.")
    p_run.add_argument("--local-llm", action="store_true", help="Request an optional local llama.cpp summary brief.")

    p_app = sub.add_parser("approvals", help="Show recommendations awaiting human approval.")
    p_app.add_argument("--assessment", help="Optional assessment ID filter (asm-...).")

    p_dec = sub.add_parser("decide", help="Record an explicit human approval gate decision.")
    p_dec.add_argument("recommendation_id", help="Recommendation ID (rec-...).")
    p_dec.add_argument("decision", choices=["approved", "rejected", "deferred"])
    p_dec.add_argument("--reviewer", default="DRACO10101", help="Reviewer name or handle.")
    p_dec.add_argument("--note", default="", help="Optional review rationale.")

    p_ej = sub.add_parser("export-json", help="Export formatted JSON evidence with SHA-256 digest.")
    p_ej.add_argument("assessment_id", help="Assessment ID (asm-...).")
    p_ej.add_argument("--stdout", action="store_true", help="Print formatted JSON to stdout instead of saving.")

    p_em = sub.add_parser("export-md", help="Export Markdown security report into reports/.")
    p_em.add_argument("assessment_id", help="Assessment ID (asm-...).")

    p_br = sub.add_parser("brief", help="Draft a defensive brief using local llama.cpp (127.0.0.1).")
    p_br.add_argument("assessment_id", help="Assessment ID (asm-...).")

    p_gt = sub.add_parser("guard-test", help="Test a request path and User-Agent against Draco Guard rules.")
    p_gt.add_argument("--path", default="/.env", help="Request path to test.")
    p_gt.add_argument("--ua", default="Mozilla/5.0", help="User-Agent string to test.")
    p_gt.add_argument("--ip", default="127.0.0.1", help="Remote IP address.")

    sub.add_parser("interactive", help="Start the interactive draco> shell.")
    return parser


def _print_free_stack() -> None:
    print("DRACO10101 Completely Free Stack ($0 · No API keys · No subscriptions)")
    print("-" * 70)
    print("1. DRACO10101 Free CLI (ARTEX-inspired defensive engine)")
    print("   Independent, open, authorised-only multi-agent defensive pipeline.")
    print("   Not a copy of proprietary ARTEX and includes no offensive exploits.")
    print("2. llama.cpp (MIT license, local GGUF inference)")
    print("   Windows:  winget install ggml.llamacpp")
    print("   Termux:   pkg install clang cmake git && git clone https://github.com/ggml-org/llama.cpp")
    print("   Run:      llama-server -m model.gguf --host 127.0.0.1 --port 8080 -c 2048")
    print("   Low-RAM GGUF picks: SmolLM2-360M-Q4_K_M (~260 MB),")
    print("                       TinyLlama-1.1B-Q4_K_M (~670 MB),")
    print("                       Qwen2.5-1.5B-Instruct-Q4_K_M (~1.0 GB).")
    print("3. Deterministic Core v1.0 fallback")
    print("   Works with 0 MB of AI weights when llama-server is stopped.")


def run_command(argv: Sequence[str], coord: SecurityCoordinator | None = None) -> int:
    parser = _build_parser()
    try:
        args = parser.parse_args(list(argv))
    except SystemExit as exc:
        return int(exc.code or 0)

    if not args.command or args.command == "interactive":
        return _run_repl(coord or SecurityCoordinator(Path(args.root)))

    if args.command == "free-stack":
        _print_free_stack()
        return 0

    engine = coord or SecurityCoordinator(Path(args.root))

    if args.command == "status":
        ok, count, msg = engine.kb.verify_audit_chain()
        scopes = engine.kb.list_scopes()
        assets = engine.kb.list_assets()
        runs = engine.kb.list_assessments(limit=50)
        llm = engine.llm_client.check_health()
        print("DRACO10101 Free CLI · Core v1.0 ($0 offline-first)")
        print(f"  Workspace:   {engine.base_dir}")
        print(f"  Scopes:      {sum(1 for s in scopes if s['active'])} active / {len(scopes)} total")
        print(f"  Assets:      {len(assets)}")
        print(f"  Assessments: {len(runs)}")
        print(f"  Audit chain: {'OK' if ok else 'ERROR'} — {msg} ({count} entries)")
        print(f"  llama.cpp:   {llm['base_url']} — {'READY' if llm['reachable'] else 'OFFLINE'}")
        return 0

    if args.command == "scopes":
        for s in engine.kb.list_scopes():
            state = "active" if s["active"] else "inactive"
            modes = ",".join(s["allowed_modes"])
            print(f"{s['id']}  {s['target']}  [{state}]  modes={modes}  auth={s['authorization_ref']}  expires={s['expires_at']}")
        return 0

    if args.command == "assets":
        items = engine.kb.list_assets()
        if not items:
            print("No assets recorded yet.")
            return 0
        for a in items:
            print(f"{a['hostname']}  ({a['os_name']})  env={a['environment']}  packages={len(a['packages'])}")
        return 0

    if args.command == "list":
        runs = engine.kb.list_assessments(limit=25)
        if not runs:
            print("No assessments recorded yet.")
            return 0
        for r in runs:
            print(f"{r['id']}  {r['target']}  {r['mode']}  {r['status']}  risk={r['risk_score']}/100 ({r['risk_tier']})  {r['created_at']}")
        return 0

    if args.command == "run":
        log_text = Path(args.log_file).read_text(encoding="utf-8", errors="replace") if args.log_file else ""
        cfg_text = Path(args.config_file).read_text(encoding="utf-8", errors="replace") if args.config_file else ""
        res = engine.run_assessment(args.target, mode=args.mode, log_text=log_text, config_text=cfg_text)
        print(f"Assessment {res['id']} — {res['status']}")
        print(f"  Target: {res['target']} | Mode: {res['mode']} | Risk: {res['risk_score']}/100 ({res['risk_tier']})")
        print(f"  {res['summary']}")
        if args.export_json:
            out_json = engine.write_assessment_evidence(res["id"])
            if out_json:
                print(f"  JSON evidence: {out_json}")
        if args.export_md:
            ok, count, msg = engine.kb.verify_audit_chain()
            out_md = engine.report_agent.write_report(res, engine.reports_dir, fmt="md", chain_status=f"{msg} ({count})")
            print(f"  Markdown report: {out_md}")
        if args.local_llm:
            brief = engine.summarize_with_local_llm(res["id"], force_enable=True)
            print("\n[Local llama.cpp Brief]")
            print(brief["brief"] if brief["ok"] else brief["detail"])
        return 0

    if args.command == "approvals":
        runs = [engine.kb.get_assessment(args.assessment)] if args.assessment else [
            engine.kb.get_assessment(r["id"]) for r in engine.kb.list_assessments(limit=25)
        ]
        found = 0
        for rec_run in runs:
            if not rec_run:
                continue
            for rec in rec_run.get("recommendations", []):
                if rec["status"] == "pending_approval":
                    found += 1
                    print(f"{rec['id']}  [{rec_run['id']}]  {rec['title']}")
        if found == 0:
            print("No recommendations awaiting approval.")
        return 0

    if args.command == "decide":
        updated = engine.approve_or_reject(args.recommendation_id, args.decision, reviewer=args.reviewer, note=args.note)
        if not updated:
            print(f"Recommendation not found: {args.recommendation_id}", file=sys.stderr)
            return 1
        print(f"Updated {updated['id']} -> {updated['status']} by {updated['reviewer']}")
        return 0

    if args.command == "export-json":
        if args.stdout:
            payload = engine.render_assessment_evidence(args.assessment_id)
            if payload is None:
                print(f"Assessment not found: {args.assessment_id}", file=sys.stderr)
                return 1
            print(payload, end="")
            return 0
        out = engine.write_assessment_evidence(args.assessment_id)
        if not out:
            print(f"Assessment not found: {args.assessment_id}", file=sys.stderr)
            return 1
        print(f"JSON evidence written to {out}")
        return 0

    if args.command == "export-md":
        record = engine.kb.get_assessment(args.assessment_id)
        if not record:
            print(f"Assessment not found: {args.assessment_id}", file=sys.stderr)
            return 1
        ok, count, msg = engine.kb.verify_audit_chain()
        out = engine.report_agent.write_report(record, engine.reports_dir, fmt="md", chain_status=f"{msg} ({count})")
        print(f"Markdown report written to {out}")
        return 0

    if args.command == "audit":
        ok, count, msg = engine.kb.verify_audit_chain()
        print(f"Chain: {'VERIFIED' if ok else 'FAILED'} — {msg} ({count} total)")
        for entry in reversed(engine.kb.list_audit(limit=15)):
            print(f"#{entry['seq']}  {entry['timestamp']}  {entry['actor']}  {entry['action']}={entry['outcome']}  {entry['target']}  {entry['entry_hash'][:12]}")
        return 0 if ok else 2

    if args.command == "llm-check":
        info = engine.llm_client.check_health()
        print(json.dumps(info, indent=2))
        return 0 if info["reachable"] else 1

    if args.command == "brief":
        brief = engine.summarize_with_local_llm(args.assessment_id, force_enable=True)
        if brief["ok"]:
            print(brief["brief"])
            return 0
        print(brief["detail"], file=sys.stderr)
        return 1

    if args.command == "guard-test":
        guard = DracoGuard(engine.settings.get("draco_guard"))
        code, rule, detail = guard.check(args.ip, args.path, args.ua)
        print(f"HTTP {code}  rule={rule}  {detail or 'allowed'}")
        return 0

    parser.print_help()
    return 0


def _run_repl(coord: SecurityCoordinator) -> int:
    print("DRACO10101 Free CLI (interactive) — type 'help', 'free-stack', or 'exit'.")
    while True:
        try:
            line = input("draco> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return 0
        if not line:
            continue
        if line in {"exit", "quit", "q"}:
            return 0
        if line == "help":
            run_command(["--help"], coord=coord)
            continue
        try:
            tokens = shlex.split(line)
        except ValueError as exc:
            print(f"Parse error: {exc}")
            continue
        run_command(tokens, coord=coord)


if __name__ == "__main__":
    raise SystemExit(run_command(sys.argv[1:]))
