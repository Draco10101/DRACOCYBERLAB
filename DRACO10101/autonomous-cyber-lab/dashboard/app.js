(function () {
  "use strict";

  const healthEl = document.getElementById("healthStatus");
  const listEl = document.getElementById("assessmentsList");
  const formEl = document.getElementById("runForm");
  const msgEl = document.getElementById("runMessage");

  function authHeaders(extra) {
    const headers = Object.assign({}, extra || {});
    const tokenEl = document.getElementById("tokenInput");
    const token = tokenEl ? (tokenEl.value || "").trim() : "";
    if (token) {
      headers["Authorization"] = "Bearer " + token;
    }
    return headers;
  }

  async function downloadEvidence(assessmentId) {
    const safeId = String(assessmentId || "").replace(/[^a-zA-Z0-9._-]/g, "_");
    try {
      const res = await fetch(
        "/api/assessments/" + encodeURIComponent(assessmentId) + "/evidence.json",
        { headers: authHeaders() }
      );
      if (!res.ok) {
        let detail = "Unable to export JSON evidence.";
        try {
          const err = await res.json();
          detail = err.detail || err.error || detail;
        } catch (_ignore) {}
        msgEl.textContent = detail;
        return;
      }
      const text = await res.text();
      const blob = new Blob([text], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "draco-evidence-" + safeId + ".json";
      anchor.click();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    } catch (_err) {
      msgEl.textContent = "Export failed. Verify FastAPI is running on 127.0.0.1:8000.";
    }
  }

  async function refresh() {
    try {
      const [hRes, aRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/assessments"),
      ]);
      if (!hRes.ok || !aRes.ok) {
        healthEl.textContent = "Server returned an error status";
        return;
      }
      const health = await hRes.json();
      healthEl.textContent = health.audit_chain_ok
        ? "Audit chain verified (" + health.audit_entries + " entries)"
        : "Audit chain error";

      const data = await aRes.json();
      listEl.textContent = "";
      if (!data.assessments || data.assessments.length === 0) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "No assessments recorded yet.";
        listEl.appendChild(empty);
        return;
      }

      data.assessments.forEach(function (item) {
        const row = document.createElement("div");
        row.className = "item";

        const title = document.createElement("strong");
        title.textContent =
          item.target +
          " · " +
          item.mode +
          " · " +
          item.status +
          " · Risk " +
          item.risk_score +
          "/100 (" +
          item.risk_tier +
          ")";

        const summary = document.createElement("p");
        summary.className = "muted";
        summary.textContent = item.summary;

        const links = document.createElement("div");
        links.className = "links";
        const mdLink = document.createElement("a");
        mdLink.href = "/api/assessments/" + encodeURIComponent(item.id) + "/report.md";
        mdLink.textContent = "Markdown report";
        const htmlLink = document.createElement("a");
        htmlLink.href = "/api/assessments/" + encodeURIComponent(item.id) + "/report.html";
        htmlLink.textContent = "HTML report";
        const jsonBtn = document.createElement("button");
        jsonBtn.type = "button";
        jsonBtn.className = "link-btn";
        jsonBtn.textContent = "JSON evidence";
        jsonBtn.addEventListener("click", function () {
          downloadEvidence(item.id);
        });
        links.appendChild(mdLink);
        links.appendChild(htmlLink);
        links.appendChild(jsonBtn);

        row.appendChild(title);
        row.appendChild(summary);
        row.appendChild(links);
        listEl.appendChild(row);
      });
    } catch (_err) {
      healthEl.textContent = "Unable to reach local FastAPI server";
    }
  }

  formEl.addEventListener("submit", async function (event) {
    event.preventDefault();
    msgEl.textContent = "Running assessment...";
    try {
      const headers = authHeaders({ "Content-Type": "application/json" });
      const res = await fetch("/api/assessments/run", {
        method: "POST",
        headers: headers,
        body: JSON.stringify({
          target: document.getElementById("targetInput").value.trim(),
          mode: document.getElementById("modeSelect").value,
          log_text: document.getElementById("logInput").value,
          config_text: document.getElementById("configInput").value,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        msgEl.textContent = data.detail || data.error || "Assessment failed.";
        return;
      }
      msgEl.textContent = data.status + ": " + data.summary;
      await refresh();
    } catch (_err) {
      msgEl.textContent = "Request failed. Verify FastAPI is running on 127.0.0.1:8000.";
    }
  });

  refresh();
})();
