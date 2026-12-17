import { useEffect, useRef, useState } from 'react';
import { Download, Play, RotateCcw, Trash2 } from 'lucide-react';

interface ConsoleEntry {
  id: string;
  level: 'log' | 'warn' | 'error' | 'info';
  text: string;
}

interface SandboxPreset {
  id: string;
  label: string;
  code: string;
}

const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'hello',
    label: 'Lab Greeting',
    code: `console.log("Initializing DRACO10101 sandbox...");
const sum = (a, b) => a + b;
console.log("2 + 3 =", sum(2, 3));
console.log("Hardware profile:", { pc: "Tecra A9", mobile: "Mobicel P12" });`,
  },
  {
    id: 'subnet-calc',
    label: 'IPv4 CIDR Helper',
    code: `function describeCidr(cidrPrefix) {
  const hostBits = 32 - cidrPrefix;
  const total = Math.pow(2, hostBits);
  const usable = cidrPrefix >= 31 ? total : Math.max(0, total - 2);
  return { prefix: "/" + cidrPrefix, totalAddresses: total, usableHosts: usable };
}

[24, 26, 28, 30].forEach((p) => console.log(describeCidr(p)));`,
  },
  {
    id: 'ram-budget',
    label: '2 GB RAM Budget',
    code: `const profiles = [
  { name: "Browsing", paused: ["WSearch", "Spooler", "SysMain"], reserveMb: 920 },
  { name: "Coding", paused: ["WSearch", "Spooler", "TabletInputService"], reserveMb: 860 },
  { name: "Normal", paused: [], reserveMb: 640 },
];

profiles.forEach((p) => {
  console.log(p.name + " -> Est. free headroom: " + p.reserveMb + " MB | Paused: " + (p.paused.join(", ") || "none"));
});`,
  },
];

function buildSandboxedRunnerHtml(userCode: string, runId: string): string {
  const encoded = JSON.stringify(userCode).replace(/</g, '\\u003c');
  const safeRunId = JSON.stringify(runId);

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body>
<script>
(function () {
  var RUN_ID = ${safeRunId};
  function send(level, parts) {
    try {
      var text = parts.map(function (arg) {
        if (typeof arg === "object" && arg !== null) {
          try { return JSON.stringify(arg, null, 2); } catch (e) { return String(arg); }
        }
        return String(arg);
      }).join(" ");
      parent.postMessage({ source: "draco-sandbox", runId: RUN_ID, level: level, text: text }, "*");
    } catch (e) {}
  }

  console.log = function () { send("log", Array.prototype.slice.call(arguments)); };
  console.warn = function () { send("warn", Array.prototype.slice.call(arguments)); };
  console.error = function () { send("error", Array.prototype.slice.call(arguments)); };

  try {
    var code = ${encoded};
    var fn = new Function(code);
    var res = fn();
    if (res !== undefined) {
      send("info", ["->", res]);
    }
    parent.postMessage({ source: "draco-sandbox", runId: RUN_ID, done: true }, "*");
  } catch (err) {
    send("error", [err && err.message ? err.name + ": " + err.message : String(err)]);
    parent.postMessage({ source: "draco-sandbox", runId: RUN_ID, done: true, failed: true }, "*");
  }
})();
</script>
</body>
</html>`;
}

function buildStandaloneSnippetHtml(userCode: string): string {
  const safeCode = JSON.stringify(userCode).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DRACO10101 · Offline Snippet Runner</title>
  <style>
    body { margin: 0; padding: 20px; background: #0b0f0d; color: #eef4f0; font-family: ui-monospace, Consolas, monospace; }
    pre { background: #121815; border: 1px solid #233029; border-radius: 8px; padding: 14px; white-space: pre-wrap; color: #34d399; }
  </style>
</head>
<body>
  <h2 style="font-size:15px;margin:0 0 12px;">DRACO10101 Offline Snippet Output</h2>
  <pre id="out">Running...</pre>
  <script>
    (function () {
      var out = document.getElementById("out");
      var lines = [];
      var origLog = console.log;
      console.log = function () {
        lines.push(Array.prototype.slice.call(arguments).map(function (a) {
          return typeof a === "object" ? JSON.stringify(a) : String(a);
        }).join(" "));
        origLog.apply(console, arguments);
      };
      try {
        var r = new Function(${safeCode})();
        if (r !== undefined) lines.push("-> " + r);
        out.textContent = lines.join("\\n") || "(completed with no output)";
      } catch (e) {
        out.style.color = "#f87171";
        out.textContent = String(e);
      }
    })();
  </script>
</body>
</html>`;
}

export function CodexSandboxTool() {
  const [code, setCode] = useState(SANDBOX_PRESETS[0].code);
  const [selectedPreset, setSelectedPreset] = useState(SANDBOX_PRESETS[0].id);
  const [entries, setEntries] = useState<ConsoleEntry[]>([
    {
      id: 'init-1',
      level: 'info',
      text: 'Isolated iframe sandbox ready. Select Run Code to execute JavaScript in an opaque origin.',
    },
  ]);
  const [status, setStatus] = useState<'Ready' | 'Running' | 'Completed' | 'Error'>('Ready');
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [iframeSrcDoc, setIframeSrcDoc] = useState<string | null>(null);
  const activeRunIdRef = useRef<string>('');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as
        | {
            source?: string;
            runId?: string;
            level?: ConsoleEntry['level'];
            text?: string;
            done?: boolean;
            failed?: boolean;
          }
        | undefined;
      if (!data || data.source !== 'draco-sandbox') return;
      if (data.runId !== activeRunIdRef.current) return;

      if (data.text !== undefined && data.level) {
        setEntries((prev) => [
          ...prev,
          {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            level: data.level!,
            text: data.text!,
          },
        ]);
      }

      if (data.done) {
        setStatus(data.failed ? 'Error' : 'Completed');
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const updateCursorPos = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    const before = el.value.slice(0, el.selectionStart);
    const lines = before.split('\n');
    setCursor({
      ln: lines.length,
      col: (lines[lines.length - 1]?.length ?? 0) + 1,
    });
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.slice(0, start) + '  ' + code.slice(end);
      setCode(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
          updateCursorPos(textareaRef.current);
        }
      });
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runCode();
    }
  };

  const runCode = () => {
    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    activeRunIdRef.current = runId;
    setEntries([]);
    setStatus('Running');
    setIframeSrcDoc(buildSandboxedRunnerHtml(code, runId));
  };

  const handleClearConsole = () => {
    setEntries([{ id: `clr-${Date.now()}`, level: 'info', text: 'Console cleared.' }]);
    setStatus('Ready');
  };

  const handleDownloadRunner = () => {
    const html = buildStandaloneSnippetHtml(code);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `draco-snippet-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#233029] pb-5">
        <div>
          <p className="text-xs font-semibold text-emerald-400">
            Sandboxed JS Runner · Termux & Desktop Offline Compatible
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#EEF4F0] tracking-tight mt-1">
            Codex Code Sandbox
          </h1>
          <p className="text-sm text-[#9FB0A6] mt-1 max-w-2xl">
            Write and test lightweight JavaScript helpers inside a sandboxed iframe with an opaque origin (zero access to app state or LocalStorage).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={runCode}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Run Code</span>
          </button>

          <button
            type="button"
            onClick={handleClearConsole}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear Output</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadRunner}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Export .html</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {SANDBOX_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setSelectedPreset(preset.id);
                setCode(preset.code);
                setStatus('Ready');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                selectedPreset === preset.id
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-[#0B0F0D] text-[#9FB0A6] border-[#233029] hover:text-[#EEF4F0]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            const current =
              SANDBOX_PRESETS.find((p) => p.id === selectedPreset) ||
              SANDBOX_PRESETS[0];
            setCode(current.code);
          }}
          className="inline-flex items-center gap-1.5 text-xs text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Preset</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#0B0F0D] border border-[#233029] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2 bg-[#18201B] border-b border-[#233029] flex items-center justify-between text-xs text-[#9FB0A6] font-mono">
            <span>sandbox.js (Tab inserts 2 spaces · Ctrl+Enter runs)</span>
            <span className="tabular-nums text-emerald-400">
              Ln {cursor.ln}, Col {cursor.col}
            </span>
          </div>

          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              updateCursorPos(e.currentTarget);
            }}
            onClick={(e) => updateCursorPos(e.currentTarget)}
            onKeyUp={(e) => updateCursorPos(e.currentTarget)}
            onKeyDown={handleEditorKeyDown}
            spellCheck={false}
            aria-label="Codex JavaScript snippet editor"
            className="w-full min-h-[300px] p-4 bg-[#0B0F0D] text-[#EEF4F0] font-mono text-xs sm:text-sm leading-relaxed focus:outline-none resize-y"
          />
        </div>

        <div className="lg:col-span-5 bg-[#0B0F0D] border border-[#233029] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2 bg-[#18201B] border-b border-[#233029] flex items-center justify-between text-xs font-mono">
            <span className="text-[#9FB0A6]">Output Console</span>
            <span
              className={
                status === 'Error'
                  ? 'text-red-400'
                  : status === 'Completed'
                    ? 'text-emerald-400'
                    : 'text-[#9FB0A6]'
              }
            >
              {status}
            </span>
          </div>

          <div className="flex-1 min-h-[300px] max-h-[420px] overflow-y-auto p-4 font-mono text-xs space-y-2">
            {entries.length === 0 ? (
              <p className="text-[#6E8377]">No console output yet.</p>
            ) : (
              entries.map((entry) => (
                <pre
                  key={entry.id}
                  className={`whitespace-pre-wrap break-words leading-relaxed ${
                    entry.level === 'error'
                      ? 'text-red-400'
                      : entry.level === 'warn'
                        ? 'text-amber-300'
                        : entry.level === 'info'
                          ? 'text-[#9FB0A6]'
                          : 'text-emerald-300'
                  }`}
                >
                  {entry.text}
                </pre>
              ))
            )}
          </div>
        </div>
      </div>

      {iframeSrcDoc !== null && (
        <iframe
          ref={iframeRef}
          title="Isolated Codex Execution Frame"
          sandbox="allow-scripts"
          srcDoc={iframeSrcDoc}
          className="hidden"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
