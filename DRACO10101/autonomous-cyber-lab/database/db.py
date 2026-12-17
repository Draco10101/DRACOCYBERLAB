from __future__ import annotations

import hashlib
import json
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _compute_entry_hash(
    timestamp: str,
    actor: str,
    action: str,
    target: str,
    outcome: str,
    details_json: str,
    prev_hash: str,
) -> str:
    payload = "|".join([timestamp, actor, action, target, outcome, details_json, prev_hash])
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


class KnowledgeBase:
    """SQLite-backed shared security knowledge base with hash-chained audit logging."""

    def __init__(self, db_path: Path, schema_path: Path | None = None) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.schema_path = schema_path or (Path(__file__).resolve().parent / "schema.sql")
        self._audit_lock = threading.Lock()
        self._init_schema()

    @contextmanager
    def _connect(self, immediate: bool = False) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(
            str(self.db_path),
            timeout=10.0,
            isolation_level=None if immediate else "",
        )
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA foreign_keys = ON;")
            conn.execute("PRAGMA busy_timeout = 5000;")
            if immediate:
                conn.execute("BEGIN IMMEDIATE;")
            yield conn
            if immediate:
                conn.execute("COMMIT;")
            else:
                conn.commit()
        except Exception:
            if immediate and conn.in_transaction:
                conn.execute("ROLLBACK;")
            elif not immediate:
                conn.rollback()
            raise
        finally:
            conn.close()

    def _init_schema(self) -> None:
        schema_sql = self.schema_path.read_text(encoding="utf-8")
        with self._connect() as conn:
            conn.executescript(schema_sql)

    def seed_scopes_from_policy(self, scopes: list[dict[str, Any]]) -> None:
        now = utc_now()
        with self._connect() as conn:
            for item in scopes:
                conn.execute(
                    """
                    INSERT OR IGNORE INTO scope_rules
                    (id, target, cidr_or_host, authorization_ref, allowed_modes_json, expires_at, active, notes, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(item["id"]),
                        str(item["target"]),
                        str(item["cidr_or_host"]),
                        str(item["authorization_ref"]),
                        json.dumps(list(item.get("allowed_modes", []))),
                        str(item["expires_at"]),
                        1 if item.get("active", True) else 0,
                        str(item.get("notes", "")),
                        now,
                    ),
                )

    def list_scopes(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM scope_rules ORDER BY target ASC").fetchall()
        result: list[dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["allowed_modes"] = json.loads(item.pop("allowed_modes_json"))
            item["active"] = bool(item["active"])
            result.append(item)
        return result

    def upsert_scope(self, scope: dict[str, Any]) -> dict[str, Any]:
        now = utc_now()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO scope_rules
                (id, target, cidr_or_host, authorization_ref, allowed_modes_json, expires_at, active, notes, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(target) DO UPDATE SET
                    cidr_or_host = excluded.cidr_or_host,
                    authorization_ref = excluded.authorization_ref,
                    allowed_modes_json = excluded.allowed_modes_json,
                    expires_at = excluded.expires_at,
                    active = excluded.active,
                    notes = excluded.notes
                """,
                (
                    str(scope["id"]),
                    str(scope["target"]),
                    str(scope["cidr_or_host"]),
                    str(scope["authorization_ref"]),
                    json.dumps(list(scope["allowed_modes"])),
                    str(scope["expires_at"]),
                    1 if scope.get("active", True) else 0,
                    str(scope.get("notes", "")),
                    now,
                ),
            )
        return self.get_scope_by_target(str(scope["target"])) or scope

    def get_scope_by_target(self, target: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM scope_rules WHERE lower(target) = lower(?)",
                (target.strip(),),
            ).fetchone()
        if not row:
            return None
        item = dict(row)
        item["allowed_modes"] = json.loads(item.pop("allowed_modes_json"))
        item["active"] = bool(item["active"])
        return item

    def upsert_asset(self, asset: dict[str, Any]) -> dict[str, Any]:
        now = utc_now()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO assets (id, hostname, os_name, environment, packages_json, notes, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(hostname) DO UPDATE SET
                    os_name = excluded.os_name,
                    environment = excluded.environment,
                    packages_json = excluded.packages_json,
                    notes = excluded.notes,
                    updated_at = excluded.updated_at
                """,
                (
                    str(asset["id"]),
                    str(asset["hostname"]),
                    str(asset["os_name"]),
                    str(asset["environment"]),
                    json.dumps(list(asset.get("packages", []))),
                    str(asset.get("notes", "")),
                    now,
                ),
            )
        return self.get_asset_by_hostname(str(asset["hostname"])) or asset

    def get_asset_by_hostname(self, hostname: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM assets WHERE lower(hostname) = lower(?)",
                (hostname.strip(),),
            ).fetchone()
        if not row:
            return None
        item = dict(row)
        item["packages"] = json.loads(item.pop("packages_json"))
        return item

    def list_assets(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM assets ORDER BY hostname ASC").fetchall()
        out: list[dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["packages"] = json.loads(item.pop("packages_json"))
            out.append(item)
        return out

    def save_assessment(
        self,
        assessment: dict[str, Any],
        findings: list[dict[str, Any]],
        recommendations: list[dict[str, Any]],
    ) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO assessments
                (id, target, mode, authorization_ref, status, risk_score, risk_tier, summary, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    assessment["id"],
                    assessment["target"],
                    assessment["mode"],
                    assessment.get("authorization_ref", ""),
                    assessment["status"],
                    int(assessment.get("risk_score", 0)),
                    assessment.get("risk_tier", "Low"),
                    assessment.get("summary", ""),
                    assessment["created_at"],
                ),
            )
            for f in findings:
                conn.execute(
                    """
                    INSERT INTO findings
                    (id, assessment_id, agent, category, severity, title, detail, evidence, remediation, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        f["id"],
                        assessment["id"],
                        f["agent"],
                        f["category"],
                        f["severity"],
                        f["title"],
                        f["detail"],
                        f.get("evidence", ""),
                        f.get("remediation", ""),
                        f["created_at"],
                    ),
                )
            for rec in recommendations:
                conn.execute(
                    """
                    INSERT INTO recommendations
                    (id, assessment_id, finding_id, title, action_steps, rollback_steps, impact, status, reviewer, review_note, reviewed_at, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_approval', '', '', '', ?)
                    """,
                    (
                        rec["id"],
                        assessment["id"],
                        rec["finding_id"],
                        rec["title"],
                        rec["action_steps"],
                        rec["rollback_steps"],
                        rec["impact"],
                        rec["created_at"],
                    ),
                )

    def get_assessment(self, assessment_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM assessments WHERE id = ?",
                (assessment_id,),
            ).fetchone()
            if not row:
                return None
            findings = [
                dict(r)
                for r in conn.execute(
                    "SELECT * FROM findings WHERE assessment_id = ? ORDER BY created_at ASC",
                    (assessment_id,),
                ).fetchall()
            ]
            recs = [
                dict(r)
                for r in conn.execute(
                    "SELECT * FROM recommendations WHERE assessment_id = ? ORDER BY created_at ASC",
                    (assessment_id,),
                ).fetchall()
            ]
        data = dict(row)
        data["findings"] = findings
        data["recommendations"] = recs
        return data

    def list_assessments(self, limit: int = 25) -> list[dict[str, Any]]:
        safe_limit = max(1, min(int(limit), 100))
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM assessments ORDER BY created_at DESC LIMIT ?",
                (safe_limit,),
            ).fetchall()
        return [dict(r) for r in rows]

    def decide_recommendation(
        self,
        rec_id: str,
        decision: str,
        reviewer: str,
        note: str = "",
    ) -> dict[str, Any] | None:
        allowed = {"approved", "rejected", "deferred"}
        if decision not in allowed:
            raise ValueError(f"Unsupported decision: {decision}")
        now = utc_now()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE recommendations
                SET status = ?, reviewer = ?, review_note = ?, reviewed_at = ?
                WHERE id = ?
                """,
                (decision, reviewer.strip() or "DRACO10101", note.strip(), now, rec_id),
            )
            row = conn.execute(
                "SELECT * FROM recommendations WHERE id = ?",
                (rec_id,),
            ).fetchone()
        return dict(row) if row else None

    def append_audit(
        self,
        actor: str,
        action: str,
        outcome: str,
        target: str = "",
        details: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        timestamp = utc_now()
        details_json = json.dumps(details or {}, sort_keys=True)
        with self._audit_lock, self._connect(immediate=True) as conn:
            prev_row = conn.execute(
                "SELECT entry_hash FROM audit_log ORDER BY seq DESC LIMIT 1"
            ).fetchone()
            prev_hash = str(prev_row["entry_hash"]) if prev_row else "GENESIS"
            entry_hash = _compute_entry_hash(
                timestamp, actor, action, target, outcome, details_json, prev_hash
            )
            cur = conn.execute(
                """
                INSERT INTO audit_log
                (timestamp, actor, action, target, outcome, details_json, prev_hash, entry_hash)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (timestamp, actor, action, target, outcome, details_json, prev_hash, entry_hash),
            )
            seq = cur.lastrowid
        return {
            "seq": seq,
            "timestamp": timestamp,
            "actor": actor,
            "action": action,
            "target": target,
            "outcome": outcome,
            "details": details or {},
            "prev_hash": prev_hash,
            "entry_hash": entry_hash,
        }

    def list_audit(self, limit: int = 100) -> list[dict[str, Any]]:
        safe_limit = max(1, min(int(limit), 500))
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM audit_log ORDER BY seq DESC LIMIT ?",
                (safe_limit,),
            ).fetchall()
        out: list[dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["details"] = json.loads(item.pop("details_json"))
            out.append(item)
        return out

    def verify_audit_chain(self) -> tuple[bool, int, str]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM audit_log ORDER BY seq ASC").fetchall()
        expected_prev = "GENESIS"
        for row in rows:
            if row["prev_hash"] != expected_prev:
                return False, len(rows), f"Broken previous hash link at seq {row['seq']}"
            recomputed = _compute_entry_hash(
                row["timestamp"],
                row["actor"],
                row["action"],
                row["target"],
                row["outcome"],
                row["details_json"],
                row["prev_hash"],
            )
            if recomputed != row["entry_hash"]:
                return False, len(rows), f"Hash mismatch at seq {row['seq']}"
            expected_prev = row["entry_hash"]
        return True, len(rows), "Audit chain verified"

    def latest_audit_hash(self) -> str:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT entry_hash FROM audit_log ORDER BY seq DESC LIMIT 1"
            ).fetchone()
        return str(row["entry_hash"]) if row else "GENESIS"

    def list_audit_for_assessment(
        self,
        assessment_id: str,
        recommendation_ids: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        rec_set = set(recommendation_ids or [])
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM audit_log ORDER BY seq ASC").fetchall()
        matched: list[dict[str, Any]] = []
        for row in rows:
            details = json.loads(row["details_json"])
            linked_id = details.get("assessment_id") if isinstance(details, dict) else None
            if linked_id == assessment_id or (rec_set and row["target"] in rec_set):
                item = dict(row)
                item["details"] = details
                item.pop("details_json", None)
                matched.append(item)
        return matched
