import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Play,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFENCE_MODES,
  DEFAULT_ADVISORIES,
  DEFAULT_ASSETS,
  DEFAULT_SCOPE_RULES,
  SAMPLE_CONFIGS,
  SAMPLE_LOGS,
} from '../../data/defenceDefaults';
import {
  AdvisoryEntry,
  AgentNodeId,
  ApprovalStatus,
  AssessmentRun,
  AssetRecord,
  AuditEntry,
  DefenceMode,
  DefensiveRecommendation,
  NodeRunStatus,
  ScopeRule,
  SecurityFinding,
} from '../../types/defence';
import {
  analyzeLogs,
  auditConfiguration,
  buildAssessmentId,
  buildRecommendations,
  computeRiskSummary,
  createAuditEntry,
  evaluateScope,
  matchVulnerabilities,
  verifyAuditChain,
} from '../../utils/defenceEngine';
import {
  readLocalJson as readStore,
  writeLocalJson as writeStore,
} from '../../utils/browserHelpers';
import {
  BACKEND_URL_KEY,
  checkLocalBackend,
  DEFAULT_BACKEND_URL,
  DEFAULT_LLAMA_URL,
  DEFENCE_STORAGE_KEYS as KEYS,
  LLAMA_MODEL_KEY,
  LLAMA_URL_KEY,
  LocalBackendHealth,
  pullLocalBackendSnapshot,
  runLocalBackendAssessment,
  sendLocalBackendDecision,
} from '../../utils/localBridge';
import { FreeCliTab } from './FreeCliTab';
import { LocalBackendPanel } from './LocalBackendPanel';

const AgentArchitectureFlow = lazy(() =>
  import('./AgentArchitectureFlow').then((m) => ({ default: m.AgentArchitectureFlow }))
);
const AnalysisWorkbenchTab = lazy(() =>
  import('./AnalysisWorkbenchTab').then((m) => ({ default: m.AnalysisWorkbenchTab }))
);
const GovernanceReportTab = lazy(() =>
  import('./GovernanceReportTab').then((m) => ({ default: m.GovernanceReportTab }))
);
const TermuxBlueprintTab = lazy(() =>
  import('./TermuxBlueprintTab').then((m) => ({ default: m.TermuxBlueprintTab }))
);
const TriageChatTab = lazy(() =>
  import('./TriageChatTab').then((m) => ({ default: m.TriageChatTab }))
);
const RiskTrendPanel = lazy(() =>
  import('./RiskTrendPanel').then((m) => ({ default: m.RiskTrendPanel }))
);

type DefenceTab = 'cli' | 'triage' | 'pipeline' | 'modules' | 'governance' | 'blueprint';

interface DefenceFrameworkViewProps {
  onLaunchGame?: () => void;
}

function mergeByKey<T>(incoming: T[], existing: T[], keyOf: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of incoming) map.set(keyOf(item).toLowerCase(), item);
  for (const item of existing) {
    const k = keyOf(item).toLowerCase();
    if (!map.has(k)) map.set(k, item);
  }
  return Array.from(map.values());
}

function TabLoadingFallback() {
  return (
    <div
      className="bg-[#121815] border border-[#233029] rounded-xl p-6 min-h-[320px] flex items-center justify-center text-xs text-[#9FB0A6]"
      role="status"
    >
      Loading workspace module...
    </div>
  );
}


const IDLE_NODES: Record<AgentNodeId, NodeRunStatus> = {
  dashboard: 'idle',
  coordinator: 'idle',
  scope: 'idle',
  assets: 'idle',
  logs: 'idle',
  vuln: 'idle',
  config: 'idle',
  kb: 'idle',
  risk: 'idle',
  approval: 'idle',
  recommendations: 'idle',
  report: 'idle',
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function DefenceFrameworkView({ onLaunchGame }: DefenceFrameworkViewProps) {
  const [activeTab, setActiveTab] = useState<DefenceTab>('cli');
  const [mode, setMode] = useState<DefenceMode>(() =>
    readStore(KEYS.mode, 'OFFLINE')
  );
  const [scopeRules, setScopeRules] = useState<ScopeRule[]>(() =>
    readStore(KEYS.scopes, DEFAULT_SCOPE_RULES)
  );
  const [assets, setAssets] = useState<AssetRecord[]>(() =>
    readStore(KEYS.assets, DEFAULT_ASSETS)
  );
  const [advisories, setAdvisories] = useState<AdvisoryEntry[]>(() =>
    readStore(KEYS.advisories, DEFAULT_ADVISORIES)
  );
  const [runs, setRuns] = useState<AssessmentRun[]>(() =>
    readStore(KEYS.runs, [])
  );
  const [findings, setFindings] = useState<SecurityFinding[]>(() =>
    readStore(KEYS.findings, [])
  );
  const [recommendations, setRecommendations] = useState<
    DefensiveRecommendation[]
  >(() => readStore(KEYS.recommendations, []));
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>(() =>
    readStore(KEYS.audit, [])
  );
  const auditRef = useRef<AuditEntry[]>(auditEntries);
  const auditQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const [selectedTarget, setSelectedTarget] = useState('isolated-nginx-lab');
  const [logText, setLogText] = useState(SAMPLE_LOGS.sshAndGuard.text);
  const [configText, setConfigText] = useState(SAMPLE_CONFIGS.sshNginx.text);
  const [isRunning, setIsRunning] = useState(false);
  const [nodeStatuses, setNodeStatuses] =
    useState<Record<AgentNodeId, NodeRunStatus>>(IDLE_NODES);
  const [activeRunId, setActiveRunId] = useState<string | null>(
    () => runs[0]?.id ?? null
  );
  const [runFeedback, setRunFeedback] = useState<string | null>(null);
  const [chainCheck, setChainCheck] = useState<{
    valid: boolean;
    count: number;
    message: string;
  } | null>(null);
  const [llamaUrl, setLlamaUrl] = useState(() =>
    readStore(LLAMA_URL_KEY, DEFAULT_LLAMA_URL)
  );
  const [llamaModel, setLlamaModel] = useState(() =>
    readStore(LLAMA_MODEL_KEY, 'local-gguf')
  );
  const [backendUrl, setBackendUrl] = useState(() =>
    readStore(BACKEND_URL_KEY, DEFAULT_BACKEND_URL)
  );
  // Optional bearer token for the user's own loopback FastAPI server; kept strictly in JS memory.
  const [backendToken, setBackendToken] = useState('');
  const [backendHealth, setBackendHealth] = useState<LocalBackendHealth | null>(null);
  const [backendBusy, setBackendBusy] = useState<'idle' | 'check' | 'pull' | 'run'>('idle');
  const [backendNote, setBackendNote] = useState<{
    tone: 'idle' | 'ok' | 'warn';
    text: string;
  } | null>(null);

  useEffect(() => writeStore(KEYS.mode, mode), [mode]);
  useEffect(() => writeStore(KEYS.scopes, scopeRules), [scopeRules]);
  useEffect(() => writeStore(KEYS.assets, assets), [assets]);
  useEffect(() => writeStore(KEYS.advisories, advisories), [advisories]);
  useEffect(() => writeStore(KEYS.runs, runs), [runs]);
  useEffect(() => writeStore(KEYS.findings, findings), [findings]);
  useEffect(() => writeStore(KEYS.recommendations, recommendations), [recommendations]);
  useEffect(() => writeStore(LLAMA_URL_KEY, llamaUrl), [llamaUrl]);
  useEffect(() => writeStore(LLAMA_MODEL_KEY, llamaModel), [llamaModel]);
  useEffect(() => writeStore(BACKEND_URL_KEY, backendUrl), [backendUrl]);
  useEffect(() => {
    auditRef.current = auditEntries;
    writeStore(KEYS.audit, auditEntries);
  }, [auditEntries]);

  const scopePreview = useMemo(
    () => evaluateScope(selectedTarget, mode, scopeRules),
    [selectedTarget, mode, scopeRules]
  );

  const targetChoices = useMemo(() => {
    const names = new Set<string>();
    scopeRules.forEach((r) => names.add(r.target));
    assets.forEach((a) => names.add(a.hostname));
    return Array.from(names);
  }, [scopeRules, assets]);

  const latestRun = runs.find((r) => r.id === activeRunId) ?? runs[0] ?? null;

  const pendingApprovalsCount = useMemo(
    () => recommendations.filter((r) => r.status === 'pending_approval').length,
    [recommendations]
  );

  const activeScopeCount = useMemo(
    () => scopeRules.filter((r) => r.active).length,
    [scopeRules]
  );

  const latestFindings = useMemo(
    () => (latestRun ? findings.filter((f) => f.assessmentId === latestRun.id) : []),
    [findings, latestRun]
  );

  const findingCountsByAgent = useMemo(() => {
    if (!latestRun) return {};
    return {
      logs: latestFindings.filter((f) => f.agent === 'Log Analysis').length,
      vuln: latestFindings.filter((f) => f.agent === 'Vulnerability Intelligence').length,
      config: latestFindings.filter((f) => f.agent === 'Configuration Audit').length,
    };
  }, [latestFindings, latestRun]);

  const appendAudit = (params: {
    actor: string;
    action: string;
    target: string;
    outcome: string;
    details: string;
  }): Promise<AuditEntry> => {
    const task = auditQueueRef.current.then(async () => {
      const nextEntry = await createAuditEntry(auditRef.current, params);
      const nextChain = [...auditRef.current, nextEntry];
      auditRef.current = nextChain;
      setAuditEntries(nextChain);
      setChainCheck(null);
      return nextEntry;
    });
    auditQueueRef.current = task.catch(() => undefined);
    return task;
  };

  const handleRunAssessment = async (
    targetOverride?: string,
    keepTab = false
  ): Promise<string> => {
    if (isRunning) return 'An assessment is already running.';
    const targetToRun = (targetOverride ?? selectedTarget).trim() || selectedTarget;
    if (targetOverride !== undefined) {
      setSelectedTarget(targetToRun);
    }
    setIsRunning(true);
    setRunFeedback(null);
    if (!keepTab) {
      setActiveTab('pipeline');
    }

    const assessmentId = buildAssessmentId();
    const createdAt = new Date().toISOString();

    const setStage = (patch: Partial<Record<AgentNodeId, NodeRunStatus>>) =>
      setNodeStatuses((prev) => ({ ...prev, ...patch }));

    setNodeStatuses({ ...IDLE_NODES, dashboard: 'complete', coordinator: 'running' });
    await delay(110);

    setStage({ coordinator: 'complete', scope: 'running' });
    await delay(120);

    const decision = evaluateScope(targetToRun, mode, scopeRules);
    if (!decision.allowed) {
      const blockedRun: AssessmentRun = {
        id: assessmentId,
        target: decision.target || targetToRun,
        mode,
        authorizationRef: decision.authorizationRef,
        status: 'blocked_by_scope',
        riskScore: 0,
        riskTier: 'Low',
        severityCounts: { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 },
        summary: decision.reason,
        createdAt,
      };
      await appendAudit({
        actor: 'Scope Controller',
        action: 'SCOPE_CHECK',
        target: decision.target || targetToRun,
        outcome: 'DENIED',
        details: `${assessmentId} (${mode}): ${decision.reason}`,
      });
      setRuns((prev) => [blockedRun, ...prev]);
      setActiveRunId(assessmentId);
      setStage({
        scope: 'blocked',
        assets: 'blocked',
        logs: 'blocked',
        vuln: 'blocked',
        config: 'blocked',
        kb: 'idle',
        risk: 'idle',
        approval: 'idle',
        recommendations: 'idle',
        report: 'complete',
      });
      const blockedMsg = `Blocked by Scope Controller: ${decision.reason}`;
      setRunFeedback(blockedMsg);
      setIsRunning(false);
      return blockedMsg;
    }

    await appendAudit({
      actor: 'Scope Controller',
      action: 'SCOPE_CHECK',
      target: decision.target,
      outcome: 'ALLOWED',
      details: `${assessmentId} (${mode}) authorised under ${decision.authorizationRef}`,
    });

    setStage({
      scope: 'complete',
      assets: 'running',
      logs: 'running',
      vuln: 'running',
      config: 'running',
    });
    await delay(140);

    const asset = assets.find(
      (a) => a.hostname.toLowerCase() === decision.target.toLowerCase()
    );
    const logFindings = analyzeLogs(logText, assessmentId);
    const vulnFindings = matchVulnerabilities(
      asset?.packages ?? [],
      advisories,
      assessmentId
    );
    const configFindings = auditConfiguration(configText, assessmentId);
    const allNewFindings = [...logFindings, ...vulnFindings, ...configFindings];

    setStage({
      assets: 'complete',
      logs: 'complete',
      vuln: 'complete',
      config: 'complete',
      kb: 'running',
    });
    await delay(100);

    setStage({ kb: 'complete', risk: 'running' });
    await delay(100);

    const risk = computeRiskSummary(allNewFindings);
    const newRecs = buildRecommendations(risk.prioritised, assessmentId);

    const runRecord: AssessmentRun = {
      id: assessmentId,
      target: decision.target,
      mode,
      authorizationRef: decision.authorizationRef,
      status: newRecs.length > 0 ? 'awaiting_approval' : 'completed',
      riskScore: risk.riskScore,
      riskTier: risk.riskTier,
      severityCounts: risk.counts,
      summary: `Completed defensive assessment in ${mode} mode under ${decision.authorizationRef}. Found ${allNewFindings.length} issue(s) (Risk ${risk.riskScore}/100, ${risk.riskTier}); ${newRecs.length} recommendation(s) queued for explicit human approval.`,
      createdAt,
    };

    await appendAudit({
      actor: 'Security Coordinator',
      action: 'ASSESSMENT_COMPLETE',
      target: decision.target,
      outcome: 'OK',
      details: `${assessmentId}: ${allNewFindings.length} findings, ${newRecs.length} recommendations, risk ${risk.riskScore}/100`,
    });
    setFindings((prev) => [...risk.prioritised, ...prev]);
    setRecommendations((prev) => [...newRecs, ...prev]);
    setRuns((prev) => [runRecord, ...prev]);
    setActiveRunId(assessmentId);
    setChainCheck(null);
    setStage({
      risk: 'complete',
      approval: newRecs.length > 0 ? 'awaiting' : 'complete',
      recommendations: 'complete',
      report: 'complete',
    });
    setRunFeedback(runRecord.summary);
    setIsRunning(false);
    return runRecord.summary;
  };

  const handleDecideRecommendation = async (
    recId: string,
    decision: Exclude<ApprovalStatus, 'pending_approval'>,
    reviewer: string,
    note: string
  ) => {
    const now = new Date().toISOString();
    const updatedRecs = recommendations.map((r) =>
      r.id === recId
        ? { ...r, status: decision, reviewer, reviewNote: note.trim(), reviewedAt: now }
        : r
    );
    setRecommendations(updatedRecs);
    const targetRec = recommendations.find((r) => r.id === recId);
    if (targetRec) {
      await appendAudit({
        actor: reviewer,
        action: 'HUMAN_APPROVAL_GATE',
        target: recId,
        outcome: decision.toUpperCase(),
        details: `${targetRec.title}${note.trim() ? ` — ${note.trim()}` : ''}`,
      });
      const stillPending = updatedRecs.some(
        (r) =>
          r.assessmentId === targetRec.assessmentId &&
          r.status === 'pending_approval'
      );
      if (!stillPending) {
        setRuns((prev) =>
          prev.map((run) =>
            run.id === targetRec.assessmentId
              ? { ...run, status: 'completed' }
              : run
          )
        );
        if (latestRun?.id === targetRec.assessmentId) {
          setNodeStatuses((prev) => ({ ...prev, approval: 'complete' }));
        }
      }
      if (backendHealth?.ok) {
        await sendLocalBackendDecision({
          rawUrl: backendUrl,
          token: backendToken,
          recId,
          decision,
          reviewer,
          note,
        });
      }
    }
  };

  const handleCheckBackend = async (): Promise<string> => {
    setBackendBusy('check');
    setBackendNote(null);
    try {
      const res = await checkLocalBackend(backendUrl);
      setBackendHealth(res);
      return res.message;
    } finally {
      setBackendBusy('idle');
    }
  };

  const handlePullBackend = async (): Promise<string> => {
    setBackendBusy('pull');
    setBackendNote(null);
    try {
      const res = await pullLocalBackendSnapshot(backendUrl, backendToken);
      if (!res.ok) {
        setBackendNote({ tone: 'warn', text: res.error });
        return res.error;
      }
      const snap = res.snapshot;
      setScopeRules((prev) => mergeByKey(snap.scopes, prev, (s) => s.target));
      setAssets((prev) => mergeByKey(snap.assets, prev, (a) => a.hostname));
      setRuns((prev) =>
        mergeByKey(snap.runs, prev, (r) => r.id).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        )
      );
      setFindings((prev) => mergeByKey(snap.findings, prev, (f) => f.id));
      setRecommendations((prev) => mergeByKey(snap.recommendations, prev, (r) => r.id));
      if (snap.runs[0]) setActiveRunId(snap.runs[0].id);
      await appendAudit({
        actor: 'Local Backend Bridge',
        action: 'BACKEND_PULL',
        target: backendUrl,
        outcome: 'OK',
        details: `Merged ${snap.scopes.length} scopes, ${snap.assets.length} assets, ${snap.runs.length} runs from SQLite (${snap.auditEntriesCount} server audit entries).`,
      });
      const msg = `Pulled ${snap.scopes.length} scope(s), ${snap.assets.length} asset(s), and ${snap.runs.length} run(s) from the local Python server into browser storage.`;
      setBackendNote({ tone: 'ok', text: msg });
      setBackendHealth((prev) =>
        prev ? { ...prev, ok: true, auditEntries: snap.auditEntriesCount } : prev
      );
      return msg;
    } finally {
      setBackendBusy('idle');
    }
  };

  const handleRunRemoteAssessment = async (): Promise<void> => {
    setBackendBusy('run');
    setBackendNote(null);
    try {
      const res = await runLocalBackendAssessment({
        rawUrl: backendUrl,
        token: backendToken,
        target: selectedTarget,
        mode,
        logText,
        configText,
      });
      if (!res.ok) {
        setBackendNote({ tone: 'warn', text: res.error });
        return;
      }
      setRuns((prev) => [res.run, ...prev.filter((r) => r.id !== res.run.id)]);
      setFindings((prev) => mergeByKey(res.findings, prev, (f) => f.id));
      setRecommendations((prev) => mergeByKey(res.recommendations, prev, (r) => r.id));
      setActiveRunId(res.run.id);
      setRunFeedback(`[Local Python server] ${res.run.summary}`);
      await appendAudit({
        actor: 'Local Backend Bridge',
        action: 'BACKEND_RUN',
        target: res.run.target,
        outcome: res.run.status === 'blocked_by_scope' ? 'DENIED' : 'OK',
        details: `${res.run.id}: ${res.findings.length} findings, risk ${res.run.riskScore}/100 (stored in local SQLite).`,
      });
      setBackendNote({
        tone: res.run.status === 'blocked_by_scope' ? 'warn' : 'ok',
        text: `Saved ${res.run.id} on local SQLite (${res.findings.length} findings, ${res.recommendations.length} queued recommendations).`,
      });
    } finally {
      setBackendBusy('idle');
    }
  };

  const handleVerifyChain = async () => {
    const result = await verifyAuditChain(auditEntries);
    setChainCheck(result);
  };

  const activeModeSpec = DEFENCE_MODES.find((m) => m.id === mode)!;

  return (
    <div className="space-y-4">
      <section className="bg-[#121815] border border-[#233029] rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-xl sm:text-2xl font-bold text-[#EEF4F0] tracking-tight text-balance">
              DRACO10101 Cyber Defence Workbench
            </h1>
            <p className="text-xs sm:text-sm text-[#9FB0A6]">
              Offline-first defensive assessment, scope checks, local triage, and human-approved remediation.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1 shrink-0">
            <div
              className="grid grid-cols-4 gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg"
              role="radiogroup"
              aria-label="Operating mode"
            >
              {DEFENCE_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={mode === m.id}
                  onClick={() => setMode(m.id)}
                  className={`px-2.5 py-1.5 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === m.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#6E8377] max-w-xs sm:text-right">
              {activeModeSpec.description}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-[#233029] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <label className="flex items-center gap-2 text-xs text-[#9FB0A6] shrink-0">
              <span>Target</span>
              <input
                list="draco-scope-targets"
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
                placeholder="Enter hostname..."
                aria-label="Assessment target hostname"
                className="w-48 px-3 py-1.5 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <datalist id="draco-scope-targets">
                {targetChoices.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>

            <div
              className={`flex items-center gap-1.5 text-xs min-w-0 ${
                scopePreview.allowed ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {scopePreview.allowed ? (
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{scopePreview.reason}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleRunAssessment()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>{isRunning ? 'Running...' : 'Run Assessment'}</span>
          </button>
        </div>

        {runFeedback && (
          <div
            role="status"
            className={`pt-3 border-t border-[#233029] flex flex-wrap items-center justify-between gap-2 text-xs ${
              runFeedback.startsWith('Blocked')
                ? 'text-red-400'
                : 'text-emerald-300'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {runFeedback.startsWith('Blocked') ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{runFeedback}</span>
            </span>
            {latestRun && latestRun.status !== 'blocked_by_scope' && (
              <button
                type="button"
                onClick={() => setActiveTab('governance')}
                className="font-semibold text-[#EEF4F0] underline underline-offset-4 cursor-pointer"
              >
                Review Approval Gate &amp; Report
              </button>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#121815] border border-[#233029] rounded-xl divide-x divide-[#233029] overflow-hidden">
        <button
          type="button"
          onClick={() => setActiveTab('modules')}
          className="text-left px-4 py-3 hover:bg-[#18201B] transition-colors cursor-pointer border-b lg:border-b-0 border-[#233029]"
        >
          <div className="text-xs text-[#9FB0A6]">Approved Scopes</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#EEF4F0] mt-0.5">
            {activeScopeCount}
            <span className="text-xs font-normal text-[#6E8377]">
              {' '}/ {scopeRules.length} · {assets.length} assets
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('governance')}
          className="text-left px-4 py-3 hover:bg-[#18201B] transition-colors cursor-pointer border-b lg:border-b-0 border-[#233029]"
        >
          <div className="text-xs text-[#9FB0A6]">Latest Risk Score</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#EEF4F0] mt-0.5">
            {latestRun ? latestRun.riskScore : '—'}
            <span className="text-xs font-normal text-[#6E8377]">
              {' '}/ 100{latestRun ? ` · ${latestRun.riskTier}` : ''}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('governance')}
          className="text-left px-4 py-3 hover:bg-[#18201B] transition-colors cursor-pointer border-l-0 lg:border-l"
        >
          <div className="text-xs text-[#9FB0A6]">Awaiting Approval</div>
          <div className="text-lg font-bold font-mono tabular-nums text-amber-300 mt-0.5">
            {pendingApprovalsCount}
            <span className="text-xs font-normal text-[#6E8377]"> · human gate</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('governance')}
          className="text-left px-4 py-3 hover:bg-[#18201B] transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#9FB0A6]">Audit Chain</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#EEF4F0] mt-0.5">
            {auditEntries.length}
            <span className="text-xs font-normal text-emerald-400"> · SHA-256</span>
          </div>
        </button>
      </div>

      {runs.length > 0 ? (
        <Suspense
          fallback={
            <div className="bg-[#121815] border border-[#233029] rounded-xl p-5 text-xs text-[#9FB0A6]">
              Loading risk &amp; vulnerability trend chart...
            </div>
          }
        >
          <RiskTrendPanel
            runs={runs}
            findings={findings}
            onSelectRun={(runId) => {
              setActiveRunId(runId);
              setActiveTab('governance');
            }}
          />
        </Suspense>
      ) : (
        <div className="bg-[#121815] border border-[#233029] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9FB0A6]">
          <span>
            <strong className="text-[#EEF4F0] font-semibold">Historical Risk &amp; Vulnerability Trends:</strong>{' '}
            Charts appear automatically after your first assessment run.
          </span>
          <button
            type="button"
            onClick={() => void handleRunAssessment()}
            className="text-emerald-400 hover:underline font-medium whitespace-nowrap cursor-pointer"
          >
            Run first assessment
          </button>
        </div>
      )}

      <div
        className="flex items-center gap-1 p-1 bg-[#121815] border border-[#233029] rounded-lg overflow-x-auto max-w-full"
        role="tablist"
        aria-label="Cyber Defence workspace views"
      >
        {[
          { id: 'cli' as DefenceTab, label: 'Free CLI' },
          { id: 'triage' as DefenceTab, label: 'Triage Chat' },
          { id: 'pipeline' as DefenceTab, label: 'Pipeline' },
          { id: 'modules' as DefenceTab, label: 'Scope & Modules' },
          { id: 'governance' as DefenceTab, label: 'Reports & Gate' },
          { id: 'blueprint' as DefenceTab, label: 'Termux & Setup' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'cli' && (
        <FreeCliTab
          mode={mode}
          onChangeMode={setMode}
          scopeRules={scopeRules}
          assets={assets}
          runs={runs}
          findings={findings}
          recommendations={recommendations}
          auditEntries={auditEntries}
          llamaUrl={llamaUrl}
          onLlamaUrlChange={setLlamaUrl}
          llamaModel={llamaModel}
          onLlamaModelChange={setLlamaModel}
          onRunAssessmentForTarget={(target) => handleRunAssessment(target, true)}
          onDecideRecommendation={(id, dec, rev, note) =>
            void handleDecideRecommendation(id, dec, rev, note)
          }
          onCheckBackend={handleCheckBackend}
          onPullBackend={handlePullBackend}
          onOpenTriageChat={() => setActiveTab('triage')}
          onLaunchGame={onLaunchGame}
          backendPanel={
            <LocalBackendPanel
              backendUrl={backendUrl}
              onBackendUrlChange={setBackendUrl}
              backendToken={backendToken}
              onBackendTokenChange={setBackendToken}
              health={backendHealth}
              busyAction={backendBusy}
              actionNote={backendNote}
              selectedTarget={selectedTarget}
              onCheck={async () => {
                await handleCheckBackend();
              }}
              onPull={async () => {
                await handlePullBackend();
              }}
              onRunRemote={handleRunRemoteAssessment}
            />
          }
        />
      )}

      {activeTab === 'triage' && (
        <Suspense fallback={<TabLoadingFallback />}>
          <TriageChatTab
            llamaUrl={llamaUrl}
            llamaModel={llamaModel}
            backendUrl={backendUrl}
            backendToken={backendToken}
            activeLogText={logText}
            latestRun={latestRun}
            latestFindings={latestFindings}
          />
        </Suspense>
      )}

      {activeTab === 'pipeline' && (
        <Suspense fallback={<TabLoadingFallback />}>
          <AgentArchitectureFlow
            nodeStatuses={nodeStatuses}
            findingCountsByAgent={findingCountsByAgent}
          />
        </Suspense>
      )}

      {activeTab === 'modules' && (
        <Suspense fallback={<TabLoadingFallback />}>
          <AnalysisWorkbenchTab
            scopeRules={scopeRules}
            onAddScope={(rule) => setScopeRules((prev) => [rule, ...prev])}
            onToggleScope={(id) =>
              setScopeRules((prev) =>
                prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
              )
            }
            onDeleteScope={(id) =>
              setScopeRules((prev) => prev.filter((r) => r.id !== id))
            }
            assets={assets}
            onAddAsset={(asset) => setAssets((prev) => [asset, ...prev])}
            onDeleteAsset={(id) =>
              setAssets((prev) => prev.filter((a) => a.id !== id))
            }
            advisories={advisories}
            onAddAdvisory={(adv) => setAdvisories((prev) => [adv, ...prev])}
            logText={logText}
            onLogTextChange={setLogText}
            configText={configText}
            onConfigTextChange={setConfigText}
            onRunAssessment={() => void handleRunAssessment()}
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
          />
        </Suspense>
      )}

      {activeTab === 'governance' && (
        <Suspense fallback={<TabLoadingFallback />}>
          <GovernanceReportTab
            runs={runs}
            activeRunId={activeRunId}
            onSelectRun={setActiveRunId}
            findings={findings}
            recommendations={recommendations}
            onDecideRecommendation={(id, dec, rev, note) =>
              void handleDecideRecommendation(id, dec, rev, note)
            }
            auditEntries={auditEntries}
            chainCheck={chainCheck}
            onVerifyChain={() => void handleVerifyChain()}
          />
        </Suspense>
      )}

      {activeTab === 'blueprint' && (
        <Suspense fallback={<TabLoadingFallback />}>
          <TermuxBlueprintTab />
        </Suspense>
      )}
    </div>
  );
}
