import {
  LocalNote,
  SKILL_CATEGORIES,
  SoftwareProject,
  TechnicalSkill,
} from '../types/dashboard';

function escapeForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function generateStandaloneVanillaHtml(payload: {
  projects: SoftwareProject[];
  skills: TechnicalSkill[];
  notes: LocalNote[];
}): string {
  const embeddedJson = escapeForInlineScript(payload);
  const categoryOptionsHtml = SKILL_CATEGORIES.map(
    (cat) => `<option>${cat.replace(/&/g, '&amp;')}</option>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none';" />
  <title>DRACO10101 · Draco10101 Cyber Lab (Offline Dashboard)</title>
  <style>
    :root {
      --bg: #0b0f0d;
      --surface: #121815;
      --surface-2: #18201b;
      --border: #233029;
      --ink: #eef4f0;
      --muted: #9fb0a6;
      --accent: #059669;
      --accent-bright: #34d399;
      --danger: #f87171;
      --warn: #fbbf24;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.5;
    }
    :focus-visible {
      outline: 2px solid var(--accent-bright);
      outline-offset: 2px;
    }
    .layout {
      max-width: 1120px;
      margin: 0 auto;
      padding: 20px 16px 48px;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 16px;
    }
    h1 { font-size: 20px; margin: 0; letter-spacing: -0.01em; }
    .sub { font-size: 13px; color: var(--muted); margin: 2px 0 0; }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      padding: 4px;
      border-radius: 8px;
    }
    .tab-btn {
      border: 0;
      background: transparent;
      color: var(--muted);
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .tab-btn.active {
      background: var(--accent);
      color: #ffffff;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 18px;
      margin-bottom: 16px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
    }
    .kpi-label { font-size: 12px; color: var(--muted); }
    .kpi-value {
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-size: 20px;
      font-weight: 700;
      color: var(--ink);
      margin-top: 2px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 12px;
    }
    label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 4px;
    }
    input, select, textarea {
      width: 100%;
      padding: 9px 11px;
      border: 1px solid var(--border);
      border-radius: 8px;
      font-size: 14px;
      font-family: inherit;
      background: var(--bg);
      color: var(--ink);
    }
    textarea { min-height: 90px; resize: vertical; }
    .mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .btn {
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--ink);
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .btn-danger {
      color: var(--danger);
      border-color: #4c1d1d;
    }
    .item {
      border-top: 1px solid var(--border);
      padding: 14px 0;
    }
    .item:first-child { border-top: 0; padding-top: 0; }
    .meta { font-size: 12px; color: var(--muted); }
    .hidden { display: none; }
    .status-bar {
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 13px;
      margin-bottom: 14px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .progress-track {
      width: 100%;
      height: 6px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 999px;
      overflow: hidden;
      margin-top: 8px;
    }
    .progress-fill {
      height: 100%;
      background: var(--accent-bright);
    }
    .ms-list {
      list-style: none;
      padding: 0;
      margin: 10px 0 0;
      display: grid;
      gap: 6px;
    }
    .ms-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: var(--muted);
    }
    .ms-item input[type="checkbox"] {
      width: auto;
      margin: 0;
      accent-color: var(--accent);
    }
    pre {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px;
      overflow-x: auto;
      white-space: pre-wrap;
      margin: 8px 0 0;
      color: #d1fae5;
    }
    @media (prefers-reduced-motion: reduce) {
      * { scroll-behavior: auto !important; transition: none !important; }
    }
  </style>
</head>
<body>
  <div class="layout">
    <header>
      <div>
        <h1>DRACO10101 · Draco10101 Cyber Lab</h1>
        <p class="sub">Offline Vanilla JS Dashboard · Windows 8.1 & Termux Compatible · LocalStorage</p>
      </div>
      <div class="row">
        <div class="tabs" role="tablist">
          <button class="tab-btn active" data-tab="projects" type="button">Projects</button>
          <button class="tab-btn" data-tab="skills" type="button">Skills</button>
          <button class="tab-btn" data-tab="notes" type="button">Notes</button>
        </div>
        <button class="btn" id="syncSeedBtn" type="button" title="Add missing records from this exported file without overwriting edits">Merge Export</button>
        <button class="btn" id="exportJsonBtn" type="button">Backup .json</button>
        <button class="btn" id="importJsonBtn" type="button">Restore .json</button>
        <input id="importJsonFile" type="file" accept="application/json,.json" class="hidden" />
      </div>
    </header>

    <div id="statusBar" class="status-bar hidden" role="status"></div>

    <div class="kpi-grid" id="summaryKpis"></div>

    <div class="card" style="padding: 12px 14px;">
      <div class="row">
        <div style="flex: 1 1 260px;">
          <input id="globalSearch" type="search" placeholder="Search projects, skills, and notes..." aria-label="Search workspace" />
        </div>
        <div class="meta" id="storageStatus">LocalStorage ready</div>
      </div>
    </div>

    <section id="panel-projects"></section>
    <section id="panel-skills" class="hidden"></section>
    <section id="panel-notes" class="hidden"></section>
  </div>

  <script>
    (function () {
      var STORAGE_KEY = "draco10101_offline_dashboard_v1";
      var SEED = ${embeddedJson};
      var state;
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        state = raw ? JSON.parse(raw) : SEED;
      } catch (e) {
        state = SEED;
      }
      if (!state || !Array.isArray(state.projects) || !Array.isArray(state.skills) || !Array.isArray(state.notes)) {
        state = SEED;
      }

      var searchQuery = "";
      var pendingRestore = null;

      function today() {
        return new Date().toISOString().slice(0, 10);
      }

      function esc(str) {
        return String(str || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function setStorageStatus(msg) {
        var el = document.getElementById("storageStatus");
        if (el) el.textContent = msg;
      }

      function showNotice(html, actionsHtml) {
        var bar = document.getElementById("statusBar");
        bar.innerHTML = '<span>' + html + '</span>' + (actionsHtml ? '<div class="row">' + actionsHtml + '</div>' : '');
        bar.classList.remove("hidden");
      }

      function hideNotice() {
        var bar = document.getElementById("statusBar");
        bar.classList.add("hidden");
        bar.innerHTML = "";
      }

      function save() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          setStorageStatus("Saved locally · " + new Date().toLocaleTimeString());
        } catch (e) {
          setStorageStatus("LocalStorage write unavailable");
        }
      }

      function matches(text) {
        if (!searchQuery) return true;
        return String(text || "").toLowerCase().indexOf(searchQuery) !== -1;
      }

      function validBackup(data) {
        return Boolean(
          data &&
          typeof data === "object" &&
          Array.isArray(data.projects) &&
          Array.isArray(data.skills) &&
          Array.isArray(data.notes)
        );
      }

      var activeTab = "projects";
      document.querySelectorAll(".tab-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          activeTab = btn.getAttribute("data-tab");
          document.querySelectorAll(".tab-btn").forEach(function (b) {
            b.classList.toggle("active", b === btn);
          });
          ["projects", "skills", "notes"].forEach(function (id) {
            document.getElementById("panel-" + id).classList.toggle("hidden", id !== activeTab);
          });
        });
      });

      document.getElementById("globalSearch").addEventListener("input", function (e) {
        searchQuery = (e.target.value || "").trim().toLowerCase();
        renderAll();
      });

      function mergeMissing(current, incoming) {
        var seen = Object.create(null);
        current.forEach(function (item) { if (item && item.id) seen[item.id] = true; });
        var added = 0;
        var next = current.slice();
        incoming.forEach(function (item) {
          if (item && item.id && !seen[item.id]) {
            next.push(item);
            added += 1;
          }
        });
        return { list: next, added: added };
      }

      document.getElementById("syncSeedBtn").addEventListener("click", function () {
        var mp = mergeMissing(state.projects, SEED.projects || []);
        var ms = mergeMissing(state.skills, SEED.skills || []);
        var mn = mergeMissing(state.notes, SEED.notes || []);
        var total = mp.added + ms.added + mn.added;
        if (total > 0) {
          state = { projects: mp.list, skills: ms.list, notes: mn.list };
          save();
          renderAll();
        }
        showNotice(
          total > 0
            ? "Merged " + mp.added + " project(s), " + ms.added + " skill(s), and " + mn.added + " note(s) from this exported file."
            : "LocalStorage already contains all records from this exported file.",
          '<button class="btn" id="dismissNoticeBtn" type="button">Dismiss</button>'
        );
        document.getElementById("dismissNoticeBtn").addEventListener("click", hideNotice);
      });

      document.getElementById("exportJsonBtn").addEventListener("click", function () {
        var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "draco10101-offline-backup-" + today() + ".json";
        a.click();
        URL.revokeObjectURL(url);
        showNotice("Exported workspace backup (.json).", '<button class="btn" id="dismissNoticeBtn" type="button">Dismiss</button>');
        document.getElementById("dismissNoticeBtn").addEventListener("click", hideNotice);
      });

      var fileInput = document.getElementById("importJsonFile");
      document.getElementById("importJsonBtn").addEventListener("click", function () {
        fileInput.click();
      });

      fileInput.addEventListener("change", function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result));
            if (!validBackup(parsed)) {
              showNotice("Invalid backup JSON: expected projects, skills, and notes arrays.", '<button class="btn" id="dismissNoticeBtn" type="button">Dismiss</button>');
              document.getElementById("dismissNoticeBtn").addEventListener("click", hideNotice);
              return;
            }
            pendingRestore = parsed;
            showNotice(
              "Ready to restore " + parsed.projects.length + " projects, " + parsed.skills.length + " skills, and " + parsed.notes.length + " notes.",
              '<button class="btn btn-primary" id="confirmRestoreBtn" type="button">Confirm Restore</button>' +
              '<button class="btn" id="cancelRestoreBtn" type="button">Cancel</button>'
            );
            document.getElementById("confirmRestoreBtn").addEventListener("click", function () {
              if (!pendingRestore) return;
              state = {
                projects: pendingRestore.projects,
                skills: pendingRestore.skills,
                notes: pendingRestore.notes
              };
              pendingRestore = null;
              save();
              renderAll();
              showNotice("Backup restored into LocalStorage.", '<button class="btn" id="dismissNoticeBtn" type="button">Dismiss</button>');
              document.getElementById("dismissNoticeBtn").addEventListener("click", hideNotice);
            });
            document.getElementById("cancelRestoreBtn").addEventListener("click", function () {
              pendingRestore = null;
              hideNotice();
            });
          } catch (err) {
            showNotice("Could not parse selected JSON file.", '<button class="btn" id="dismissNoticeBtn" type="button">Dismiss</button>');
            document.getElementById("dismissNoticeBtn").addEventListener("click", hideNotice);
          }
        };
        reader.readAsText(file);
        e.target.value = "";
      });

      function renderSummary() {
        var totalMs = 0;
        var doneMs = 0;
        state.projects.forEach(function (p) {
          if (Array.isArray(p.milestones)) {
            totalMs += p.milestones.length;
            doneMs += p.milestones.filter(function (m) { return Boolean(m.completed); }).length;
          }
        });
        document.getElementById("summaryKpis").innerHTML =
          '<div class="kpi"><div class="kpi-label">Projects</div><div class="kpi-value">' + state.projects.length + '</div></div>' +
          '<div class="kpi"><div class="kpi-label">Technical Skills</div><div class="kpi-value">' + state.skills.length + '</div></div>' +
          '<div class="kpi"><div class="kpi-label">Local Notes</div><div class="kpi-value">' + state.notes.length + '</div></div>' +
          '<div class="kpi"><div class="kpi-label">Milestones Done</div><div class="kpi-value">' + doneMs + ' / ' + totalMs + '</div></div>';
      }

      function renderProjects() {
        var el = document.getElementById("panel-projects");
        var filtered = state.projects.filter(function (p) {
          return matches([p.name, p.status, p.platform, p.mode, p.summary, p.documentation, p.localPath].join(" "));
        });

        var listHtml = filtered.map(function (p) {
          var pct = typeof p.progress === "number" ? Math.max(0, Math.min(100, p.progress)) : (p.status === "Archived" ? 100 : p.status === "Paused" ? 40 : 75);
          var msHtml = "";
          if (Array.isArray(p.milestones) && p.milestones.length > 0) {
            msHtml = '<ul class="ms-list">' + p.milestones.map(function (ms) {
              return '<li class="ms-item">' +
                '<input type="checkbox" data-toggle-ms="' + esc(p.id) + '::' + esc(ms.id) + '"' + (ms.completed ? ' checked' : '') + ' />' +
                '<span style="' + (ms.completed ? 'text-decoration:line-through;opacity:0.75;' : 'color:var(--ink);') + '">' + esc(ms.title) + '</span>' +
                '<span class="mono" style="margin-left:auto;">' + esc(ms.targetDate || "") + '</span>' +
              '</li>';
            }).join("") + '</ul>';
          }
          return '<div class="item">' +
            '<div class="row">' +
              '<div>' +
                '<div class="meta">' + esc(p.status) + ' · ' + esc(p.platform) + ' · ' + esc(p.mode || "BUILDER") + (p.deadline ? ' · Due ' + esc(p.deadline) : '') + ' · ' + pct + '%</div>' +
                '<strong>' + esc(p.name) + '</strong>' +
              '</div>' +
              '<button class="btn btn-danger" type="button" data-del-proj="' + esc(p.id) + '">Delete</button>' +
            '</div>' +
            '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
            '<p style="margin:8px 0 6px;font-size:14px;">' + esc(p.summary) + '</p>' +
            '<div class="meta mono">Local: ' + esc(p.localPath) + ' | Backup: ' + esc(p.backupPath) + '</div>' +
            msHtml +
            (p.documentation ? '<pre class="mono">' + esc(p.documentation) + '</pre>' : '') +
          '</div>';
        }).join("");

        el.innerHTML =
          '<div class="card">' +
            '<h2 style="margin:0 0 12px;font-size:16px;">Add Software Project</h2>' +
            '<form id="addProjForm">' +
              '<div class="grid-2">' +
                '<div><label>Project Name</label><input id="pName" required placeholder="e.g., Windows 8.1 Profile Script" /></div>' +
                '<div><label>Platform</label><select id="pPlat"><option>Windows 8.1 (Tecra A9)</option><option>Android / Termux (Mobicel P12)</option><option>Web / Cross-Platform</option></select></div>' +
                '<div><label>Local Path</label><input id="pPath" placeholder="C:\\\\DracoLab\\\\project" /></div>' +
                '<div><label>Deadline (optional)</label><input id="pDeadline" type="date" /></div>' +
              '</div>' +
              '<div style="margin-top:10px;"><label>Summary</label><input id="pSummary" required placeholder="What it does and how it stays reversible" /></div>' +
              '<div style="margin-top:10px;"><label>Documentation</label><textarea id="pDocs" placeholder="Setup, commands, and rollback notes..."></textarea></div>' +
              '<div style="margin-top:12px;"><button class="btn btn-primary" type="submit">Save Project</button></div>' +
            '</form>' +
          '</div>' +
          '<div class="card">' + (listHtml || '<p class="meta">No matching projects saved.</p>') + '</div>';

        document.getElementById("addProjForm").addEventListener("submit", function (e) {
          e.preventDefault();
          state.projects.unshift({
            id: "prj-" + Date.now(),
            name: document.getElementById("pName").value.trim(),
            status: "Active",
            platform: document.getElementById("pPlat").value,
            mode: "BUILDER",
            localPath: document.getElementById("pPath").value.trim() || "Local folder",
            backupPath: "Local backup",
            deadline: document.getElementById("pDeadline").value || undefined,
            progress: 25,
            summary: document.getElementById("pSummary").value.trim(),
            documentation: document.getElementById("pDocs").value.trim(),
            updatedAt: today()
          });
          save();
          renderAll();
        });

        el.querySelectorAll("[data-del-proj]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.getAttribute("data-del-proj");
            state.projects = state.projects.filter(function (p) { return p.id !== id; });
            save();
            renderAll();
          });
        });

        el.querySelectorAll("[data-toggle-ms]").forEach(function (chk) {
          chk.addEventListener("change", function () {
            var parts = chk.getAttribute("data-toggle-ms").split("::");
            var projId = parts[0];
            var msId = parts[1];
            state.projects = state.projects.map(function (p) {
              if (p.id !== projId || !Array.isArray(p.milestones)) return p;
              var nextMs = p.milestones.map(function (ms) {
                return ms.id === msId ? Object.assign({}, ms, { completed: !ms.completed }) : ms;
              });
              var doneCount = nextMs.filter(function (m) { return Boolean(m.completed); }).length;
              return Object.assign({}, p, {
                milestones: nextMs,
                progress: nextMs.length > 0 ? Math.round((doneCount / nextMs.length) * 100) : p.progress,
                updatedAt: today()
              });
            });
            save();
            renderAll();
          });
        });
      }

      function renderSkills() {
        var el = document.getElementById("panel-skills");
        var filtered = state.skills.filter(function (s) {
          return matches([s.name, s.category, s.stage, s.notes].join(" "));
        });
        var listHtml = filtered.map(function (s) {
          return '<div class="item">' +
            '<div class="row">' +
              '<div>' +
                '<div class="meta">' + esc(s.category) + ' · ' + esc(s.stage) + ' · Practiced ' + esc(s.lastPracticed) + '</div>' +
                '<strong>' + esc(s.name) + '</strong>' +
              '</div>' +
              '<button class="btn btn-danger" type="button" data-del-skill="' + esc(s.id) + '">Delete</button>' +
            '</div>' +
            '<p style="margin:6px 0 0;font-size:14px;">' + esc(s.notes) + '</p>' +
          '</div>';
        }).join("");

        el.innerHTML =
          '<div class="card">' +
            '<h2 style="margin:0 0 12px;font-size:16px;">Track Technical Skill</h2>' +
            '<form id="addSkillForm">' +
              '<div class="grid-2">' +
                '<div><label>Skill Name</label><input id="sName" required placeholder="e.g., PowerShell Service Triage" /></div>' +
                '<div><label>Category</label><select id="sCat">${categoryOptionsHtml}</select></div>' +
                '<div><label>Stage</label><select id="sStage"><option>Learning</option><option>Practicing</option><option>Dependable</option></select></div>' +
                '<div><label>Notes</label><input id="sNotes" placeholder="Practical evidence or commands practiced" /></div>' +
              '</div>' +
              '<div style="margin-top:12px;"><button class="btn btn-primary" type="submit">Add Skill</button></div>' +
            '</form>' +
          '</div>' +
          '<div class="card">' + (listHtml || '<p class="meta">No matching skills tracked.</p>') + '</div>';

        document.getElementById("addSkillForm").addEventListener("submit", function (e) {
          e.preventDefault();
          state.skills.unshift({
            id: "skl-" + Date.now(),
            name: document.getElementById("sName").value.trim(),
            category: document.getElementById("sCat").value,
            stage: document.getElementById("sStage").value,
            lastPracticed: today(),
            notes: document.getElementById("sNotes").value.trim()
          });
          save();
          renderAll();
        });

        el.querySelectorAll("[data-del-skill]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.getAttribute("data-del-skill");
            state.skills = state.skills.filter(function (s) { return s.id !== id; });
            save();
            renderAll();
          });
        });
      }

      function renderNotes() {
        var el = document.getElementById("panel-notes");
        var filtered = state.notes.filter(function (n) {
          return matches([n.title, n.topic, n.mode, n.body].join(" "));
        });
        var listHtml = filtered.map(function (n) {
          return '<div class="item">' +
            '<div class="row">' +
              '<div>' +
                '<div class="meta">' + esc(n.topic) + ' · ' + esc(n.mode || "ADMIN") + ' · ' + esc(n.updatedAt) + '</div>' +
                '<strong>' + esc(n.title) + '</strong>' +
              '</div>' +
              '<button class="btn btn-danger" type="button" data-del-note="' + esc(n.id) + '">Delete</button>' +
            '</div>' +
            '<pre>' + esc(n.body) + '</pre>' +
          '</div>';
        }).join("");

        el.innerHTML =
          '<div class="card">' +
            '<h2 style="margin:0 0 12px;font-size:16px;">New Local Note</h2>' +
            '<form id="addNoteForm">' +
              '<div class="grid-2">' +
                '<div><label>Title</label><input id="nTitle" required placeholder="e.g., Shizuku rish verification" /></div>' +
                '<div><label>Topic</label><select id="nTopic"><option>Project Note</option><option>Termux & Shizuku</option><option>PowerShell & PC</option><option>Operations</option></select></div>' +
              '</div>' +
              '<div style="margin-top:10px;"><label>Content</label><textarea id="nBody" required placeholder="Write note..."></textarea></div>' +
              '<div style="margin-top:12px;"><button class="btn btn-primary" type="submit">Save Note</button></div>' +
            '</form>' +
          '</div>' +
          '<div class="card">' + (listHtml || '<p class="meta">No matching notes saved.</p>') + '</div>';

        document.getElementById("addNoteForm").addEventListener("submit", function (e) {
          e.preventDefault();
          state.notes.unshift({
            id: "note-" + Date.now(),
            title: document.getElementById("nTitle").value.trim(),
            topic: document.getElementById("nTopic").value,
            mode: "ADMIN",
            body: document.getElementById("nBody").value,
            pinned: false,
            updatedAt: today()
          });
          save();
          renderAll();
        });

        el.querySelectorAll("[data-del-note]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.getAttribute("data-del-note");
            state.notes = state.notes.filter(function (n) { return n.id !== id; });
            save();
            renderAll();
          });
        });
      }

      function renderAll() {
        renderSummary();
        renderProjects();
        renderSkills();
        renderNotes();
      }

      renderAll();
    })();
  </script>
</body>
</html>`;
}
