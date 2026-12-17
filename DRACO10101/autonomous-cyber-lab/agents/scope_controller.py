from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any

VALID_MODES = {"OFFLINE", "RESEARCH", "DEFENCE", "LAB"}


@dataclass(frozen=True)
class ScopeDecision:
    allowed: bool
    target: str
    mode: str
    reason: str
    authorization_ref: str = ""
    scope_id: str = ""


class ScopeController:
    """Enforces documented authorization, expiry dates, and allowed operating modes."""

    def __init__(self, policy: dict[str, Any]) -> None:
        self.policy = policy

    def evaluate(
        self,
        target: str,
        mode: str,
        scope_rule: dict[str, Any] | None,
        today: date | None = None,
    ) -> ScopeDecision:
        clean_target = (target or "").strip()
        clean_mode = (mode or "").strip().upper()
        check_date = today or date.today()

        if not clean_target:
            return ScopeDecision(False, "", clean_mode, "Target name is required.")

        allowed_global = {m.upper() for m in self.policy.get("operating_modes", VALID_MODES)}
        if clean_mode not in allowed_global:
            return ScopeDecision(
                False,
                clean_target,
                clean_mode,
                f"Operating mode '{clean_mode}' is not permitted by security policy.",
            )

        if scope_rule is None:
            return ScopeDecision(
                False,
                clean_target,
                clean_mode,
                f"Target '{clean_target}' is not listed in approved scope rules. External or undocumented targets are blocked.",
            )

        if not scope_rule.get("active", False):
            return ScopeDecision(
                False,
                clean_target,
                clean_mode,
                f"Scope rule for '{clean_target}' is inactive.",
                scope_id=str(scope_rule.get("id", "")),
            )

        auth_ref = str(scope_rule.get("authorization_ref", "")).strip()
        if self.policy.get("require_documented_authorization", True) and not auth_ref:
            return ScopeDecision(
                False,
                clean_target,
                clean_mode,
                f"Missing documented authorization reference for '{clean_target}'.",
                scope_id=str(scope_rule.get("id", "")),
            )

        expires_raw = str(scope_rule.get("expires_at", "")).strip()
        try:
            expires_date = date.fromisoformat(expires_raw)
        except ValueError:
            return ScopeDecision(
                False,
                clean_target,
                clean_mode,
                f"Invalid authorization expiry date '{expires_raw}' for '{clean_target}'.",
                scope_id=str(scope_rule.get("id", "")),
            )

        if check_date > expires_date:
            return ScopeDecision(
                False,
                clean_target,
                clean_mode,
                f"Authorization '{auth_ref}' expired on {expires_date.isoformat()}.",
                authorization_ref=auth_ref,
                scope_id=str(scope_rule.get("id", "")),
            )

        permitted_modes = {str(m).upper() for m in scope_rule.get("allowed_modes", [])}
        if clean_mode not in permitted_modes:
            return ScopeDecision(
                False,
                clean_target,
                clean_mode,
                f"Mode '{clean_mode}' is not authorised for '{clean_target}' (allowed: {', '.join(sorted(permitted_modes)) or 'none'}).",
                authorization_ref=auth_ref,
                scope_id=str(scope_rule.get("id", "")),
            )

        return ScopeDecision(
            True,
            clean_target,
            clean_mode,
            f"Authorised under {auth_ref} through {expires_date.isoformat()}.",
            authorization_ref=auth_ref,
            scope_id=str(scope_rule.get("id", "")),
        )
