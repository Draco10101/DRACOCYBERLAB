from __future__ import annotations

import hmac
import json
import os
import posixpath
import re
import time
from pathlib import Path
from typing import Any, Literal
from urllib.parse import unquote, urlparse

from agents.coordinator import SecurityCoordinator

BASE_DIR = Path(__file__).resolve().parent
_SUSPICIOUS_UA_RE = re.compile(r"(artex-enrich|norma/|sqlmap|nuclei|ffuf)", re.IGNORECASE)
_TRAP_PATH_RE = re.compile(
    r"^/(\.env|\.git|wp-login\.php|wp-admin|actuator|api/debug)(/|$)", re.IGNORECASE
)


class DracoGuard:
    """Memory-bounded rate limiter and trap-path/UA filter for FastAPI."""

    def __init__(self, cfg: dict[str, Any] | None = None) -> None:
        c = cfg or {}
        self.enabled = bool(c.get("enabled", True))
        self.window_seconds = max(5, int(c.get("window_seconds", 60)))
        self.max_req = max(5, int(c.get("max_req_per_window", 45)))
        self.max_unique_paths = max(3, int(c.get("max_unique_paths", 15)))
        self.max_clients = max(64, int(c.get("max_tracked_clients", 2048)))
        self.trust_proxy = bool(c.get("trust_proxy", False))
        self._clients: dict[str, dict[str, Any]] = {}

    def _resolve_ip(self, remote_ip: str, forwarded_ip: str | None) -> str:
        raw = forwarded_ip.split(",", 1)[0].strip() if self.trust_proxy and forwarded_ip else ""
        return (raw or remote_ip or "unknown")[:64]

    def should_audit_burst(self, remote_ip: str, forwarded_ip: str | None = None) -> bool:
        ip = self._resolve_ip(remote_ip, forwarded_ip)
        entry = self._clients.get(ip)
        if not entry or entry.get("burst_logged"):
            return False
        entry["burst_logged"] = True
        return True

    def check(self, remote_ip: str, raw_path: str, user_agent: str, forwarded_ip: str | None = None) -> tuple[int, str, str]:
        if not self.enabled:
            return 200, "ok", ""
        ip = self._resolve_ip(remote_ip, forwarded_ip)
        raw_decoded = unquote(raw_path or "/").split("?", 1)[0].replace("\\", "/")
        decoded = posixpath.normpath(re.sub(r"/{2,}", "/", raw_decoded if raw_decoded.startswith("/") else f"/{raw_decoded}"))
        ua = re.sub(r"[\r\n\t]", " ", user_agent or "")[:240]
        if _TRAP_PATH_RE.match(decoded) or _SUSPICIOUS_UA_RE.search(ua):
            return 403, "indicator_hit", f"Blocked indicator on {decoded}"

        now = time.monotonic()
        entry = self._clients.get(ip)
        if not entry or (now - entry["start"]) > self.window_seconds:
            if not entry and len(self._clients) >= self.max_clients:
                expired = [k for k, v in self._clients.items() if (now - v["start"]) > self.window_seconds]
                for k in expired:
                    self._clients.pop(k, None)
                if len(self._clients) >= self.max_clients:
                    oldest = next(iter(self._clients))
                    self._clients.pop(oldest, None)
            entry = {"start": now, "count": 0, "paths": set(), "burst_logged": False}
            self._clients[ip] = entry

        entry["count"] += 1
        if len(entry["paths"]) <= self.max_unique_paths:
            entry["paths"].add(decoded[:240])
        if entry["count"] > self.max_req or len(entry["paths"]) > self.max_unique_paths:
            return 429, "agentic_burst", f"Rate limit exceeded ({entry['count']} reqs, {len(entry['paths'])} paths)"
        return 200, "ok", ""


def build_security_headers(settings: dict[str, Any]) -> dict[str, str]:
    """Construct strict defensive HTTP security headers from settings.json."""
    cfg = settings.get("security_headers", {})
    if not cfg.get("enabled", True):
        return {}

    connect_sources = ["'self'"]
    for origin in cfg.get("csp_connect_origins", []):
        parsed = urlparse(str(origin).strip())
        if parsed.scheme == "https" and parsed.netloc:
            connect_sources.append(f"{parsed.scheme}://{parsed.netloc}")

    frame_ancestors = str(cfg.get("frame_ancestors", "'none'")).strip() or "'none'"
    if frame_ancestors not in {"'none'", "'self'"}:
        frame_ancestors = "'none'"

    csp = "; ".join(
        [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self'",
            "img-src 'self' data:",
            f"connect-src {' '.join(connect_sources)}",
            f"frame-ancestors {frame_ancestors}",
            "base-uri 'self'",
            "form-action 'self'",
        ]
    )
    headers = {
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": str(cfg.get("referrer_policy", "strict-origin-when-cross-origin")),
        "Permissions-Policy": str(
            cfg.get("permissions_policy", "camera=(), microphone=(), geolocation=()")
        ),
    }
    if cfg.get("enable_hsts", True):
        headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return headers


def create_app(base_dir: Path = BASE_DIR):
    """Create the FastAPI local server (requires fastapi & pydantic)."""
    from fastapi import Depends, FastAPI, Header, HTTPException, Request
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, Response
    from fastapi.staticfiles import StaticFiles
    from pydantic import BaseModel, Field

    coordinator = SecurityCoordinator(base_dir)
    max_bytes = int(coordinator.settings.get("max_upload_bytes", 524288))
    security_headers = build_security_headers(coordinator.settings)
    guard = DracoGuard(coordinator.settings.get("draco_guard"))
    dashboard_dir = base_dir / "dashboard"

    app = FastAPI(
        title="DRACO10101 Autonomous Cyber Lab",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(coordinator.settings.get("allowed_origins", [])),
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.middleware("http")
    async def attach_security_headers(request: Request, call_next):
        if request.method != "OPTIONS":
            remote = request.client.host if request.client else "unknown"
            status_code, rule, detail = guard.check(
                remote_ip=remote,
                raw_path=request.url.path,
                user_agent=request.headers.get("user-agent", ""),
                forwarded_ip=request.headers.get("cf-connecting-ip"),
            )
            if status_code != 200:
                if status_code == 403 or guard.should_audit_burst(remote, request.headers.get("cf-connecting-ip")):
                    coordinator.kb.append_audit("Draco Guard", rule.upper(), str(status_code), target=request.url.path[:240], details={"detail": detail})
                extra = {"Retry-After": str(guard.window_seconds)} if status_code == 429 else {}
                msg = "Forbidden" if status_code == 403 else "Rate limit exceeded"
                return JSONResponse(status_code=status_code, content={"error": msg}, headers={**security_headers, **extra})
        response = await call_next(request)
        for key, value in security_headers.items():
            response.headers.setdefault(key, value)
        return response

    def verify_optional_token(authorization: str | None = Header(default=None)) -> None:
        configured = os.environ.get("DRACO_API_TOKEN", "").strip()
        if not configured:
            return
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="Bearer token required.")
        supplied = authorization[len("Bearer ") :].strip()
        if not hmac.compare_digest(supplied, configured):
            raise HTTPException(status_code=403, detail="Invalid bearer token.")

    class PackageItem(BaseModel):
        name: str = Field(min_length=1, max_length=120)
        version: str = Field(min_length=1, max_length=60)

    class ScopePayload(BaseModel):
        id: str = Field(min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
        target: str = Field(min_length=1, max_length=128)
        cidr_or_host: str = Field(min_length=1, max_length=128)
        authorization_ref: str = Field(min_length=1, max_length=128)
        allowed_modes: list[Literal["OFFLINE", "RESEARCH", "DEFENCE", "LAB"]] = Field(min_length=1, max_length=4)
        expires_at: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
        active: bool = True
        notes: str = Field(default="", max_length=500)

    class AssetPayload(BaseModel):
        hostname: str = Field(min_length=1, max_length=128)
        os_name: str = Field(min_length=1, max_length=128)
        environment: str = Field(default="Local Lab", max_length=80)
        packages: list[PackageItem] = Field(default_factory=list, max_length=200)
        notes: str = Field(default="", max_length=500)

    class AssessmentPayload(BaseModel):
        target: str = Field(min_length=1, max_length=128)
        mode: str = Field(default="OFFLINE", pattern=r"^(OFFLINE|RESEARCH|DEFENCE|LAB)$")
        log_text: str = Field(default="")
        config_text: str = Field(default="")
        packages: list[PackageItem] = Field(default_factory=list, max_length=200)

    class DecisionPayload(BaseModel):
        decision: str = Field(pattern=r"^(approved|rejected|deferred)$")
        reviewer: str = Field(default="DRACO10101", min_length=1, max_length=64)
        note: str = Field(default="", max_length=500)

    class ChatMessage(BaseModel):
        role: Literal["user", "assistant"]
        content: str = Field(min_length=1, max_length=2000)

    class TriageChatPayload(BaseModel):
        messages: list[ChatMessage] = Field(min_length=1, max_length=12)
        log_context: str = Field(default="", max_length=12000)
        assessment_id: str = Field(default="", max_length=20)

    if dashboard_dir.exists():
        app.mount("/static", StaticFiles(directory=str(dashboard_dir)), name="static")

    @app.get("/")
    def serve_dashboard():
        index_file = dashboard_dir / "index.html"
        if not index_file.exists():
            raise HTTPException(status_code=404, detail="Dashboard not found.")
        return FileResponse(str(index_file))

    @app.get("/api/health")
    def health():
        ok, count, msg = coordinator.kb.verify_audit_chain()
        return {"status": "ok", "version": "1.0.0", "audit_chain_ok": ok, "audit_entries": count, "audit_message": msg}

    @app.get("/api/scopes")
    def list_scopes():
        return {"scopes": coordinator.kb.list_scopes()}

    @app.post("/api/scopes", dependencies=[Depends(verify_optional_token)])
    def save_scope(payload: ScopePayload):
        saved = coordinator.kb.upsert_scope(payload.model_dump())
        coordinator.kb.append_audit("Operator", "SCOPE_UPSERT", "OK", target=payload.target, details={"auth_ref": payload.authorization_ref})
        return saved

    @app.get("/api/assets")
    def list_assets():
        return {"assets": coordinator.kb.list_assets()}

    @app.post("/api/assets", dependencies=[Depends(verify_optional_token)])
    def save_asset(payload: AssetPayload):
        return coordinator.asset_agent.record_asset(
            hostname=payload.hostname,
            os_name=payload.os_name,
            environment=payload.environment,
            packages=[p.model_dump() for p in payload.packages],
            notes=payload.notes,
        )

    @app.get("/api/assessments")
    def list_assessments():
        return {"assessments": coordinator.kb.list_assessments()}

    @app.get("/api/assessments/{assessment_id}")
    def get_assessment(assessment_id: str):
        if not re.fullmatch(r"asm-[a-f0-9]{10}", assessment_id):
            raise HTTPException(status_code=400, detail="Invalid assessment ID.")
        record = coordinator.kb.get_assessment(assessment_id)
        if not record:
            raise HTTPException(status_code=404, detail="Assessment not found.")
        return record

    @app.post("/api/assessments/run", dependencies=[Depends(verify_optional_token)])
    def run_assessment(payload: AssessmentPayload):
        total_len = len(payload.log_text.encode("utf-8")) + len(payload.config_text.encode("utf-8"))
        if total_len > max_bytes:
            raise HTTPException(status_code=413, detail=f"Combined input exceeds {max_bytes} bytes.")
        return coordinator.run_assessment(
            target=payload.target,
            mode=payload.mode,
            log_text=payload.log_text,
            config_text=payload.config_text,
            packages=[p.model_dump() for p in payload.packages],
        )

    @app.post("/api/recommendations/{rec_id}/decide", dependencies=[Depends(verify_optional_token)])
    def decide_recommendation(rec_id: str, payload: DecisionPayload):
        if not re.fullmatch(r"rec-[a-f0-9]{10}", rec_id):
            raise HTTPException(status_code=400, detail="Invalid recommendation ID.")
        updated = coordinator.approve_or_reject(
            recommendation_id=rec_id,
            decision=payload.decision,
            reviewer=payload.reviewer,
            note=payload.note,
        )
        if not updated:
            raise HTTPException(status_code=404, detail="Recommendation not found.")
        return updated

    @app.get("/api/assessments/{assessment_id}/report.{fmt}")
    def export_report(assessment_id: str, fmt: str):
        if fmt not in {"md", "html"} or not re.fullmatch(r"asm-[a-f0-9]{10}", assessment_id):
            raise HTTPException(status_code=400, detail="Invalid report request.")
        record = coordinator.kb.get_assessment(assessment_id)
        if not record:
            raise HTTPException(status_code=404, detail="Assessment not found.")
        ok, count, msg = coordinator.kb.verify_audit_chain()
        status = f"{msg} ({count} entries)" if ok else msg
        if fmt == "html":
            return HTMLResponse(
                content=coordinator.report_agent.render_html(record, chain_status=status),
                headers={
                    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
                    "Content-Disposition": f'inline; filename="report-{assessment_id}.html"',
                },
            )
        return PlainTextResponse(content=coordinator.report_agent.render_markdown(record, chain_status=status), media_type="text/markdown")

    @app.get("/api/assessments/{assessment_id}/evidence.json", dependencies=[Depends(verify_optional_token)])
    def export_evidence(assessment_id: str):
        if not re.fullmatch(r"asm-[a-f0-9]{10}", assessment_id):
            raise HTTPException(status_code=400, detail="Invalid assessment ID.")
        payload = coordinator.render_assessment_evidence(assessment_id)
        if payload is None:
            raise HTTPException(status_code=404, detail="Assessment not found.")
        return Response(
            content=payload,
            media_type="application/json; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="draco-evidence-{assessment_id}.json"',
                "Cache-Control": "no-store",
                "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
            },
        )

    @app.get("/api/llm/status")
    def llm_status():
        return coordinator.llm_client.check_health()

    @app.post("/api/assessments/{assessment_id}/brief", dependencies=[Depends(verify_optional_token)])
    def local_llm_brief(assessment_id: str):
        if not re.fullmatch(r"asm-[a-f0-9]{10}", assessment_id):
            raise HTTPException(status_code=400, detail="Invalid assessment ID.")
        result = coordinator.summarize_with_local_llm(assessment_id)
        if not result["ok"]:
            raise HTTPException(status_code=int(result.get("status_code", 503)), detail=result["detail"])
        return {
            "provider": result["provider"],
            "model": result["model"],
            "brief": result["brief"],
            "detail": result["detail"],
        }

    @app.post("/api/llm/chat", dependencies=[Depends(verify_optional_token)])
    def local_llm_chat(payload: TriageChatPayload):
        clean_id = payload.assessment_id.strip()
        if clean_id and not re.fullmatch(r"asm-[a-f0-9]{10}", clean_id):
            raise HTTPException(status_code=400, detail="Invalid assessment ID.")
        result = coordinator.chat_with_local_llm(
            messages=[m.model_dump() for m in payload.messages],
            log_context=payload.log_context,
            assessment_id=clean_id,
        )
        if not result["ok"]:
            raise HTTPException(status_code=int(result.get("status_code", 503)), detail=result["detail"])
        return {
            "provider": result["provider"],
            "model": result["model"],
            "reply": result["reply"],
            "detail": result["detail"],
        }

    @app.get("/api/audit")
    def list_audit():
        ok, count, msg = coordinator.kb.verify_audit_chain()
        return {"verified": ok, "count": count, "message": msg, "entries": coordinator.kb.list_audit()}

    return app


if __name__ == "__main__":
    import uvicorn

    settings = json.loads((BASE_DIR / "config" / "settings.json").read_text(encoding="utf-8"))
    uvicorn.run(
        create_app(BASE_DIR),
        host=str(settings.get("bind_host", "127.0.0.1")),
        port=int(settings.get("bind_port", 8000)),
    )
