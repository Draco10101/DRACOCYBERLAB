from __future__ import annotations

import uuid
from typing import Any

from database.db import KnowledgeBase


class AssetInventoryAgent:
    """Records and normalises approved devices, operating systems, and software packages."""

    def __init__(self, kb: KnowledgeBase) -> None:
        self.kb = kb

    def record_asset(
        self,
        hostname: str,
        os_name: str,
        environment: str = "Local Lab",
        packages: list[dict[str, str]] | None = None,
        notes: str = "",
        asset_id: str | None = None,
    ) -> dict[str, Any]:
        normalised_packages: list[dict[str, str]] = []
        for pkg in packages or []:
            name = str(pkg.get("name", "")).strip()
            version = str(pkg.get("version", "")).strip()
            if name and version:
                normalised_packages.append({"name": name, "version": version})
        existing = self.kb.get_asset_by_hostname(hostname)
        record = {
            "id": asset_id or (existing["id"] if existing else f"ast-{uuid.uuid4().hex[:10]}"),
            "hostname": hostname.strip(),
            "os_name": os_name.strip() or "Unknown OS",
            "environment": environment.strip() or "Local Lab",
            "packages": normalised_packages,
            "notes": notes.strip(),
        }
        return self.kb.upsert_asset(record)

    def inspect_target(self, hostname: str) -> dict[str, Any] | None:
        return self.kb.get_asset_by_hostname(hostname)
