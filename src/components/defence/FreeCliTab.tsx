import { FormEvent, KeyboardEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Gamepad2, MessageSquare, Terminal } from 'lucide-react';
import {
  ApprovalStatus,
  AssessmentRun,
  AssetRecord,
  AuditEntry,
  DefenceMode,
  DefensiveRecommendation,
  ScopeRule,
  SecurityFinding,
} from '../../types/defence';
import {
  copyTextToClipboard,
  downloadTextFile,
} from '../../utils/browserHelpers';
import {
  generateAssessmentEvidenceJson,
  sanitizeEvidenceId,
  simulateDracoGuardCheck,
  verifyAuditChain,
} from '../../utils/defenceEngine';
import {
  buildTriageExportFilename,
  buildTriageSessionJson,
  buildTriageSessionText,
  checkLocalLlama as probeLocalLlama,
  DEFAULT_LLAMA_URL,
  parseLoopbackUrl,
  redactSensitiveText,
} from '../../utils/localBridge';

interface FreeCliTabProps {
  mode: DefenceMode;
  onChangeMode: (mode: DefenceMode) => void;
  scopeRules: ScopeRule[];
  assets: AssetRecord[];
  runs: AssessmentRun[];
  findings: SecurityFinding[];
  recommendations: DefensiveRecommendation[];
  auditEntries: AuditEntry[];
  llamaUrl: string;
  onLlamaUrlChange: (url: string) => void;
  llamaModel: string;
  onLlamaModelChange: (model: string) => void;
  onRunAssessmentForTarget: (target: string) => Promise<string>;
  onDecideRecommendation: (
    recId: string,
    decision: Exclude<ApprovalStatus, 'pending_approval'>,
    reviewer: string,
    note: string
  ) => void;
  onCheckBackend?: () => Promise<string>;
  onPullBackend?: () => Promise<string>;
  onOpenTriageChat?: () => void;
  onLaunchGame?: () => void;
  backendPanel?: ReactNode;
}

interface ConsoleLine {
  id: number;
  tone: 'cmd' | 'out' | 'ok' | 'warn';
  text: string;
}



const QUICK_COMMANDS = [
  'help',
  'status',
  'scopes',
  'run isolated-nginx-lab',
  'approvals',
  'guard-test /.env',
  'audit',
  'export-json',
  'backend-check',
  'llm-check',
  'triage',
];

const FREE_MODELS = [
  {
    name: 'SmolLM2-360M-Instruct (Q4_K_M)',
    size: '~260 MB',
    fit: 'Termux & 2 GB RAM laptops',
  },
  {
    name: 'TinyLlama-1.1B-Chat (Q4_K_M)',
    size: '~670 MB',
    fit: '4 GB RAM phones & PCs',
  },
  {
    name: 'Qwen2.5-1.5B-Instruct (Q4_K_M)',
    size: '~1.0 GB',
    fit: '4–8 GB RAM Windows / Linux',
  },
];

const INITIAL_LINES: ConsoleLine[] = [
  {
    id: 1,
    tone: 'ok',
    text: 'DRACO10101 Free CLI — 100% free, zero API keys, zero subscriptions.',
  },
  {
    id: 2,
    tone: 'out',
    text: 'Independent, ARTEX-inspired multi-agent defensive engine with optional local llama.cpp support.',
  },
  {
    id: 3,
    tone: 'out',
    text: "Type 'help' for commands, 'free-stack' for Windows/Termux setup, or click a shortcut below.",
  },
];

export function FreeCliTab({
  mode,
  onChangeMode,
  scopeRules,
  assets,
  runs,
  findings,
  recommendations,
  auditEntries,
  llamaUrl,
  onLlamaUrlChange,
  llamaModel,
  onLlamaModelChange,
  onRunAssessmentForTarget,
  onDecideRecommendation,
  onCheckBackend,
  onPullBackend,
  onOpenTriageChat,
  onLaunchGame,
  backendPanel,
}: FreeCliTabProps) {
  const [lines, setLines] = useState<ConsoleLine[]>(INITIAL_LINES);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [llamaState, setLlamaState] = useState<{
    tone: 'idle' | 'ok' | 'warn';
    text: string;
  }>({
    tone: 'idle',
    text: 'Not checked yet. Start llama-server locally on 127.0.0.1:8080, or stay on the built-in offline engine.',
  });
  const [briefText, setBriefText] = useState('');
  const [briefMeta, setBriefMeta] = useState<{
    source: 'llama-direct' | 'offline-rules';
    model: string;
    timestamp: string;
    runId: string;
  } | null>(null);
  const [exportingBrief, setExportingBrief] = useState<'json' | 'txt' | null>(null);
  const [checkingLlm, setCheckingLlm] = useState(false);
  const [draftingBrief, setDraftingBrief] = useState(false);
  const [platformTab, setPlatformTab] = useState<'windows' | 'termux'>('windows');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const nextIdRef = useRef(10);
  const logContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const handleDownloadCliPy = async () => {
    const mod = await import('../../../DRACO10101/autonomous-cyber-lab/draco_cli.py?raw');
    downloadTextFile('draco_cli.py', mod.default, 'text/x-python;charset=utf-8');
  };

  const handleDownloadCliCmd = async () => {
    const mod = await import('../../../DRACO10101/autonomous-cyber-lab/draco-cli.cmd?raw');
    downloadTextFile('draco-cli.cmd', mod.default, 'text/plain;charset=utf-8');
  };

  const pushLines = (entries: Array<{ tone: ConsoleLine['tone']; text: string }>) => {
    setLines((prev) => {
      const added = entries.map((item) => ({
        id: nextIdRef.current++,
        tone: item.tone,
        text: item.text,
      }));
      return [...prev, ...added].slice(-200);
    });
  };

  const handleCopy = async (id: string, text: string) => {
    if (await copyTextToClipboard(text)) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const checkLocalLlama = async (): Promise<{ ok: boolean; message: string }> => {
    setCheckingLlm(true);
    try {
      const res = await probeLocalLlama(llamaUrl);
      setLlamaState({ tone: res.ok ? 'ok' : 'warn', text: res.message });
      return res;
    } finally {
      setCheckingLlm(false);
    }
  };

  const handleDraftBrief = async () => {
    const latest = runs[0];
    if (!latest) {
      setBriefText('Run a defensive assessment first so there are redacted findings to summarize.');
      return;
    }
    const validated = parseLoopbackUrl(llamaUrl, DEFAULT_LLAMA_URL);
    if (!validated.ok) {
      setBriefText(validated.error);
      return;
    }
    setDraftingBrief(true);
    setBriefText('');
    setBriefMeta(null);
    const scopedFindings = findings
      .filter((f) => f.assessmentId === latest.id)
      .slice(0, 15)
      .map((f) => ({
        severity: f.severity,
        agent: f.agent,
        category: f.category,
        title: redactSensitiveText(f.title, 200).text,
        remediation: redactSensitiveText(f.remediation, 280).text,
      }));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch(`${validated.url}/v1/chat/completions`, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: llamaModel.trim() || 'local-gguf',
          temperature: 0.2,
          max_tokens: 450,
          messages: [
            {
              role: 'system',
              content:
                'You are the DRACO10101 defensive documentation assistant. Summarize redacted findings into concise, prioritized defensive remediation steps with rollback reminders. Never produce exploit code or offensive commands. Note that human approval is required before any system change.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                target: latest.target,
                mode: latest.mode,
                risk_score: latest.riskScore,
                risk_tier: latest.riskTier,
                findings: scopedFindings,
              }),
            },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (!content) {
        throw new Error('Empty response');
      }
      const now = new Date();
      const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      setBriefText(content);
      setBriefMeta({
        source: 'llama-direct',
        model: llamaModel.trim() || 'local-gguf',
        timestamp: ts,
        runId: latest.id,
      });
      setLlamaState({
        tone: 'ok',
        text: `Drafted locally via ${validated.url} (${llamaModel.trim() || 'local-gguf'}).`,
      });
    } catch {
      const top = scopedFindings.slice(0, 5);
      const fallback = [
        `Local llama-server is not reachable at ${validated.url}. Showing deterministic offline brief (no AI required):`,
        '',
        `Target: ${latest.target} (${latest.mode}) · Risk: ${latest.riskScore}/100 (${latest.riskTier})`,
        top.length === 0
          ? 'No findings recorded for this assessment.'
          : 'Priority actions (pending explicit human approval):',
        ...top.map((f, idx) => `${idx + 1}. [${f.severity}] ${f.title} — ${f.remediation}`),
      ].join('\n');
      const now = new Date();
      const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      setBriefText(fallback);
      setBriefMeta({
        source: 'offline-rules',
        model: 'Core v1.0 rules',
        timestamp: ts,
        runId: latest.id,
      });
    } finally {
      clearTimeout(timer);
      setDraftingBrief(false);
    }
  };

  const handleExportBrief = async (format: 'json' | 'txt') => {
    if (!briefText || exportingBrief) return;
    setExportingBrief(format);
    try {
      const run =
        (briefMeta && runs.find((r) => r.id === briefMeta.runId)) || runs[0] || null;
      const runFindings = run ? findings.filter((f) => f.assessmentId === run.id) : [];
      const params = {
        exportKind: 'remediation_brief' as const,
        route: 'direct' as const,
        endpointUrl: llamaUrl,
        modelLabel: briefMeta?.model || llamaModel || 'local-gguf',
        messages: [
          {
            id: 1,
            role: 'assistant' as const,
            content: briefText,
            source: briefMeta?.source ?? 'offline-rules',
            model: briefMeta?.model || llamaModel || 'local-gguf',
            timestamp: briefMeta?.timestamp || 'local',
          },
        ],
        logContext: '',
        attachAssessment: Boolean(run),
        latestRun: run,
        latestFindings: runFindings,
      };
      const filename = buildTriageExportFilename('triage-brief', format, run?.target);
      if (format === 'json') {
        const result = await buildTriageSessionJson(params);
        downloadTextFile(filename, result.content, 'application/json;charset=utf-8');
      } else {
        const result = buildTriageSessionText(params);
        downloadTextFile(filename, result.content, 'text/plain;charset=utf-8');
      }
      setLlamaState({ tone: 'ok', text: `Exported brief to ${filename}.` });
    } catch (err) {
      setLlamaState({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Unable to export remediation brief.',
      });
    } finally {
      setExportingBrief(null);
    }
  };

  const executeCommand = async (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;
    setHistory((prev) => [trimmed, ...prev.slice(0, 39)]);
    setHistoryIdx(-1);
    pushLines([{ tone: 'cmd', text: `draco> ${trimmed}` }]);

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    if (cmd === 'clear' || cmd === 'cls') {
      setLines([]);
      return;
    }

    if (cmd === 'help' || cmd === '?') {
      pushLines([
        {
          tone: 'out',
          text: [
            'Available commands (100% free & offline):',
            '  status                  Show scopes, runs, audit count, and llama.cpp URL',
            '  free-stack              Show the free CLI, llama.cpp, and ARTEX-inspired stack',
            '  mode <MODE>             Switch mode (OFFLINE | RESEARCH | DEFENCE | LAB)',
            '  scopes                  List approved assessment scope rules',
            '  assets                  List inventoried local assets',
            '  run <target>            Run the 8-agent defensive pipeline on a target',
            '  list                    List recent defensive assessment runs',
            '  approvals               Show recommendations awaiting human approval',
            '  approve <rec-id>        Approve a pending recommendation',
            '  reject <rec-id>         Reject a pending recommendation',
            '  guard-test <path> [ua]  Test a path and User-Agent against Draco Guard',
            '  audit                   Verify the SHA-256 hash-chained audit trail',
            '  export-json [asm-id]    Download formatted JSON evidence with SHA-256 digest',
            '  backend-check           Check the optional local Python FastAPI server',
            '  backend-pull            Pull scopes, assets, and runs from local Python server',
            '  llm-check               Check local llama.cpp server health on loopback',
            '  triage                  Open interactive local llama.cpp log-triage chat',
            '  game                    Launch Bastion Gate (2D defence game)',
            '  clear                   Clear console output',
          ].join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'free-stack') {
      pushLines([
        {
          tone: 'ok',
          text: [
            'DRACO10101 Free Stack ($0 · No API keys · No cloud required):',
            '  1. DRACO10101 Free CLI — independent, ARTEX-inspired defensive multi-agent engine',
            '     (authorised-only; not a copy of proprietary ARTEX and no offensive exploits).',
            '  2. llama.cpp — MIT-licensed local GGUF runner (default http://127.0.0.1:8080).',
            '  3. Deterministic Core v1.0 — runs offline with 0 MB of AI model weights.',
            '  Tip: Click "Download draco_cli.py" above to run on Windows or Termux.',
          ].join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'status') {
      const pending = recommendations.filter((r) => r.status === 'pending_approval').length;
      const activeScopes = scopeRules.filter((s) => s.active).length;
      pushLines([
        {
          tone: 'out',
          text: [
            `Mode: ${mode} · Scopes: ${activeScopes}/${scopeRules.length} active · Assets: ${assets.length}`,
            `Assessments: ${runs.length} · Findings: ${findings.length} · Awaiting approval: ${pending}`,
            `Audit entries: ${auditEntries.length} (SHA-256 linked) · llama.cpp: ${llamaUrl}`,
          ].join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'mode') {
      const next = (args[0] || '').toUpperCase() as DefenceMode;
      if (!['OFFLINE', 'RESEARCH', 'DEFENCE', 'LAB'].includes(next)) {
        pushLines([{ tone: 'warn', text: 'Usage: mode OFFLINE | RESEARCH | DEFENCE | LAB' }]);
        return;
      }
      onChangeMode(next);
      pushLines([{ tone: 'ok', text: `Operating mode set to ${next}.` }]);
      return;
    }

    if (cmd === 'scopes') {
      if (scopeRules.length === 0) {
        pushLines([{ tone: 'out', text: 'No scope rules configured.' }]);
        return;
      }
      pushLines([
        {
          tone: 'out',
          text: scopeRules
            .map(
              (s) =>
                `${s.target}  [${s.active ? 'active' : 'inactive'}]  modes=${s.allowedModes.join(',')}  auth=${s.authorizationRef}  expires=${s.expiresAt}`
            )
            .join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'assets') {
      pushLines([
        {
          tone: 'out',
          text:
            assets.length === 0
              ? 'No assets recorded.'
              : assets
                  .map(
                    (a) =>
                      `${a.hostname}  (${a.osName})  env=${a.environment}  packages=${a.packages.length}`
                  )
                  .join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'run') {
      const target = args[0];
      if (!target) {
        pushLines([{ tone: 'warn', text: 'Usage: run <target>  (example: run isolated-nginx-lab)' }]);
        return;
      }
      pushLines([{ tone: 'out', text: `Dispatching Security Coordinator for "${target}" in ${mode} mode...` }]);
      const summary = await onRunAssessmentForTarget(target);
      if (summary) {
        pushLines([
          {
            tone: summary.startsWith('Blocked') || summary.startsWith('An assessment') ? 'warn' : 'ok',
            text: summary,
          },
        ]);
      }
      return;
    }

    if (cmd === 'list') {
      pushLines([
        {
          tone: 'out',
          text:
            runs.length === 0
              ? 'No assessments recorded yet. Try: run isolated-nginx-lab'
              : runs
                  .slice(0, 12)
                  .map(
                    (r) =>
                      `${r.id}  ${r.target}  ${r.mode}  ${r.status}  risk=${r.riskScore}/100 (${r.riskTier})`
                  )
                  .join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'approvals') {
      const pending = recommendations.filter((r) => r.status === 'pending_approval');
      pushLines([
        {
          tone: 'out',
          text:
            pending.length === 0
              ? 'No recommendations awaiting human approval.'
              : pending
                  .slice(0, 15)
                  .map((r) => `${r.id}  [${r.assessmentId}]  ${r.title}`)
                  .join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'approve' || cmd === 'reject' || cmd === 'defer') {
      const recId = args[0];
      const target = recommendations.find((r) => r.id === recId);
      if (!recId || !target) {
        pushLines([{ tone: 'warn', text: `Recommendation not found. Run 'approvals' to list pending IDs.` }]);
        return;
      }
      const decision: Exclude<ApprovalStatus, 'pending_approval'> =
        cmd === 'approve' ? 'approved' : cmd === 'reject' ? 'rejected' : 'deferred';
      const note = args.slice(1).join(' ');
      onDecideRecommendation(recId, decision, 'DRACO10101', note);
      pushLines([{ tone: 'ok', text: `Recorded ${decision.toUpperCase()} for ${recId} (${target.title}).` }]);
      return;
    }

    if (cmd === 'guard-test') {
      const testPath = args[0] || '/.env';
      const ua = args.slice(1).join(' ') || 'Mozilla/5.0';
      const result = simulateDracoGuardCheck({
        path: testPath,
        userAgent: ua,
        remoteIp: '127.0.0.1',
        forwardedIp: '',
        trustProxy: false,
        recentRequests: 1,
        recentUniquePaths: 1,
      });
      pushLines([
        {
          tone: result.statusCode === 200 ? 'ok' : 'warn',
          text: `HTTP ${result.statusCode} · rule=${result.rule} · path=${result.normalizedPath} · ${result.detail}`,
        },
      ]);
      return;
    }

    if (cmd === 'audit') {
      const check = await verifyAuditChain(auditEntries);
      pushLines([
        {
          tone: check.valid ? 'ok' : 'warn',
          text: `${check.valid ? 'VERIFIED' : 'FAILED'}: ${check.message}`,
        },
      ]);
      return;
    }

    if (cmd === 'export-json') {
      const requestedId = args[0];
      const run = requestedId ? runs.find((r) => r.id === requestedId) : runs[0];
      if (!run) {
        pushLines([{ tone: 'warn', text: 'No matching assessment found. Run an assessment first.' }]);
        return;
      }
      const formatted = await generateAssessmentEvidenceJson({
        run,
        findings: findings.filter((f) => f.assessmentId === run.id),
        recommendations: recommendations.filter((r) => r.assessmentId === run.id),
        auditEntries,
      });
      const filename = `draco-evidence-${sanitizeEvidenceId(run.id)}.json`;
      downloadTextFile(filename, formatted, 'application/json;charset=utf-8');
      pushLines([{ tone: 'ok', text: `Downloaded ${filename} with SHA-256 integrity digest.` }]);
      return;
    }

    if (cmd === 'backend-check' && onCheckBackend) {
      const msg = await onCheckBackend();
      pushLines([{ tone: msg.startsWith('Connected') ? 'ok' : 'warn', text: msg }]);
      return;
    }

    if (cmd === 'backend-pull' && onPullBackend) {
      const msg = await onPullBackend();
      pushLines([{ tone: msg.startsWith('Pulled') ? 'ok' : 'warn', text: msg }]);
      return;
    }

    if (cmd === 'llm-check') {
      const res = await checkLocalLlama();
      pushLines([{ tone: res.ok ? 'ok' : 'warn', text: res.message }]);
      return;
    }

    if (cmd === 'triage' && onOpenTriageChat) {
      pushLines([{ tone: 'ok', text: 'Opening interactive log triage chat...' }]);
      onOpenTriageChat();
      return;
    }

    if (cmd === 'game' && onLaunchGame) {
      pushLines([{ tone: 'ok', text: 'Launching Bastion Gate...' }]);
      onLaunchGame();
      return;
    }

    pushLines([{ tone: 'warn', text: `Unknown command "${cmd}". Type 'help' to see available commands.` }]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const current = input;
    setInput('');
    void executeCommand(current);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(historyIdx + 1, history.length - 1);
      setHistoryIdx(nextIdx);
      setInput(history[nextIdx] ?? '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInput(history[nextIdx] ?? '');
      }
    }
  };

  const windowsSnippet = [
    ':: 1. Install free llama.cpp (MIT license, zero API key)',
    'winget install ggml.llamacpp',
    '',
    ':: 2. Start local server with any free GGUF model (loopback only)',
    'llama-server -m "C:\\models\\Qwen2.5-1.5B-Instruct-Q4_K_M.gguf" --host 127.0.0.1 --port 8080 -c 2048',
    '',
    ':: 3. Run the free DRACO10101 CLI (handles spaces in your folder path)',
    'draco-cli.cmd status',
    'draco-cli.cmd run --target tecra-a9-lab --export-json --local-llm',
  ].join('\n');

  const termuxSnippet = [
    '# 1. Install build tools and free llama.cpp on Android Termux',
    'pkg update && pkg install -y python clang cmake git',
    'git clone https://github.com/ggml-org/llama.cpp --depth 1',
    'cmake -S llama.cpp -B llama.cpp/build -DLLAMA_CURL=OFF && cmake --build llama.cpp/build --target llama-server -j4',
    '',
    '# 2. Start local server with a tiny free GGUF model',
    './llama.cpp/build/bin/llama-server -m ~/models/SmolLM2-360M-Instruct-Q4_K_M.gguf --host 127.0.0.1 --port 8080 -c 2048',
    '',
    '# 3. Run the free DRACO10101 CLI (pure Python stdlib, no pip needed)',
    'python draco_cli.py status',
    'python draco_cli.py run --target tecra-a9-lab --export-json --local-llm',
  ].join('\n');

  const activeSnippet = platformTab === 'windows' ? windowsSnippet : termuxSnippet;

  return (
    <div className="space-y-6">
      <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#233029]">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-bold text-[#EEF4F0] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Free Interactive CLI</span>
            </h2>
            <p className="text-xs text-[#9FB0A6] leading-relaxed">
              Completely free, offline-first command line for the ARTEX-inspired multi-agent defensive engine. Run commands here or download the standalone Python CLI for Windows and Android Termux (standard library only, no paid APIs).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadCliPy()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download draco_cli.py</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadCliCmd()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Windows Launcher</span>
            </button>
            {onOpenTriageChat && (
              <button
                type="button"
                onClick={onOpenTriageChat}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Triage Chat</span>
              </button>
            )}
            {onLaunchGame && (
              <button
                type="button"
                onClick={onLaunchGame}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Bastion Gate</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick CLI commands">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => void executeCommand(cmd)}
              className="px-2.5 py-1 font-mono text-[11px] text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/50 hover:text-[#EEF4F0] rounded-md whitespace-nowrap cursor-pointer"
            >
              {cmd}
            </button>
          ))}
        </div>

        <div
          ref={logContainerRef}
          role="log"
          aria-live="polite"
          className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-4 font-mono text-xs leading-relaxed h-72 overflow-y-auto space-y-2"
        >
          {lines.map((line) => (
            <pre
              key={line.id}
              className={`whitespace-pre-wrap break-words font-mono ${
                line.tone === 'cmd'
                  ? 'text-emerald-400 font-semibold'
                  : line.tone === 'ok'
                    ? 'text-emerald-300'
                    : line.tone === 'warn'
                      ? 'text-amber-300'
                      : 'text-[#D1DCD5]'
              }`}
            >
              {line.text}
            </pre>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label className="flex-1 flex items-center gap-2 px-3 py-2 bg-[#0B0F0D] border border-[#233029] focus-within:border-emerald-500 rounded-lg">
            <span className="font-mono text-xs font-semibold text-emerald-400 shrink-0">
              draco&gt;
            </span>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter command (e.g. status, run isolated-nginx-lab, export-json)..."
              aria-label="Free CLI command input"
              className="w-full bg-transparent font-mono text-xs text-[#EEF4F0] placeholder:text-[#6E8377] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Run
          </button>
          <button
            type="button"
            onClick={() => setLines([])}
            className="px-3 py-2 text-xs font-medium text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] hover:text-[#EEF4F0] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear
          </button>
        </form>
      </section>

      {backendPanel}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-6 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="pb-3 border-b border-[#233029]">
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Local llama.cpp Integration (Free)
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Connects strictly to loopback (<code className="font-mono">127.0.0.1</code> / <code className="font-mono">localhost</code>) with no API key. Only redacted finding summaries are sent when drafting a brief.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-[#9FB0A6]">
                <span>Local server URL</span>
                <input
                  type="text"
                  value={llamaUrl}
                  onChange={(e) => onLlamaUrlChange(e.target.value)}
                  placeholder="http://127.0.0.1:8080"
                  className="w-full px-3 py-2 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1 text-xs text-[#9FB0A6]">
                <span>Loaded GGUF model label</span>
                <input
                  type="text"
                  value={llamaModel}
                  onChange={(e) => onLlamaModelChange(e.target.value)}
                  placeholder="local-gguf"
                  className="w-full px-3 py-2 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={checkingLlm}
                onClick={() => void checkLocalLlama()}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {checkingLlm ? 'Checking...' : 'Check Connection'}
              </button>
              <button
                type="button"
                disabled={draftingBrief}
                onClick={() => void handleDraftBrief()}
                className="px-3.5 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {draftingBrief ? 'Drafting...' : 'Draft Remediation Brief'}
              </button>
            </div>

            <p
              role="status"
              className={`text-xs leading-relaxed ${
                llamaState.tone === 'ok'
                  ? 'text-emerald-300'
                  : llamaState.tone === 'warn'
                    ? 'text-amber-300'
                    : 'text-[#9FB0A6]'
              }`}
            >
              {llamaState.text}
            </p>

            {briefText && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9FB0A6]">
                  <span className="font-mono">
                    {briefMeta?.source === 'llama-direct'
                      ? `llama.cpp · ${briefMeta.model}`
                      : 'Offline rules (Core v1.0)'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={exportingBrief !== null}
                      onClick={() => void handleExportBrief('json')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      <span>{exportingBrief === 'json' ? 'Exporting...' : 'Export JSON'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingBrief !== null}
                      onClick={() => void handleExportBrief('txt')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      <span>{exportingBrief === 'txt' ? 'Exporting...' : 'Export TXT'}</span>
                    </button>
                  </div>
                </div>
                <pre className="p-3 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-xs text-[#D1DCD5] whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed">
                  {briefText}
                </pre>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#233029] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg"
                role="tablist"
                aria-label="Setup platform"
              >
                {[
                  { id: 'windows' as const, label: 'Windows' },
                  { id: 'termux' as const, label: 'Android Termux' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={platformTab === tab.id}
                    onClick={() => setPlatformTab(tab.id)}
                    className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap cursor-pointer ${
                      platformTab === tab.id
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(platformTab, activeSnippet)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {copiedId === platformTab ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Commands</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-[11px] text-[#C4D3CA] overflow-x-auto leading-relaxed">
              {activeSnippet}
            </pre>
          </div>
        </section>

        <section className="lg:col-span-6 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="pb-3 border-b border-[#233029]">
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Completely Free Stack &amp; ARTEX-Inspired Design
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Every component below runs at zero cost on your own hardware without accounts or cloud billing.
              </p>
            </div>

            <div className="divide-y divide-[#233029] text-xs">
              <div className="pb-3.5 space-y-1">
                <div className="font-semibold text-[#EEF4F0]">
                  DRACO10101 Free CLI · <span className="font-mono text-emerald-400">$0</span> · Open &amp; Offline
                </div>
                <p className="text-[#9FB0A6] leading-relaxed">
                  Independent, free multi-agent defensive engine inspired by ARTEX&apos;s coordinator-and-specialist architecture. It enforces scope checks, log/config/vulnerability analysis, human approval gates, SHA-256 audit logs, and JSON evidence exports. It is not a copy of proprietary ARTEX and never includes offensive exploit tools.
                </p>
              </div>
              <div className="py-3.5 space-y-1">
                <div className="font-semibold text-[#EEF4F0]">
                  llama.cpp (llama-server) · <span className="font-mono text-emerald-400">$0</span> · MIT License
                </div>
                <p className="text-[#9FB0A6] leading-relaxed">
                  Runs quantized open-weight GGUF models directly on your CPU or GPU with a local OpenAI-compatible HTTP endpoint on <code className="font-mono">127.0.0.1:8080</code>. Zero tokens, zero API keys, and zero external traffic.
                </p>
              </div>
              <div className="pt-3.5 space-y-1">
                <div className="font-semibold text-[#EEF4F0]">
                  Deterministic Core v1.0 · <span className="font-mono text-emerald-400">$0</span> · 0 MB Model
                </div>
                <p className="text-[#9FB0A6] leading-relaxed">
                  Full pipeline fallback using only the Python standard library and SQLite. Works smoothly on constrained 2 GB RAM laptops and Termux whenever <code className="font-mono">llama-server</code> is stopped.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#233029] space-y-2.5">
            <h3 className="text-xs font-semibold text-[#EEF4F0]">
              Recommended Free Open-Weight GGUF Models
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#233029] text-[#9FB0A6]">
                    <th className="py-1.5 pr-3 font-medium">Model</th>
                    <th className="py-1.5 pr-3 font-medium whitespace-nowrap">Size</th>
                    <th className="py-1.5 font-medium">Best Fit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#233029] text-[#C4D3CA]">
                  {FREE_MODELS.map((m) => (
                    <tr key={m.name}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-[#EEF4F0]">{m.name}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums whitespace-nowrap text-emerald-400">
                        {m.size}
                      </td>
                      <td className="py-2 text-[#9FB0A6]">{m.fit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
