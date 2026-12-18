import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ApprovalStatus,
  AssessmentRun,
  AuditEntry,
  DefensiveRecommendation,
  FindingSeverity,
  SecurityFinding,
} from '../../types/defence';
import {
  generateAssessmentEvidenceJson,
  generateDefenceHtmlReport,
  generateDefenceMarkdownReport,
  generateWorkspaceEvidenceJson,
  sanitizeEvidenceId,
} from '../../utils/defenceEngine';
import {
  copyTextToClipboard,
  downloadTextFile as downloadText,
  todayIsoDate,
} from '../../utils/browserHelpers';
import { EvidenceVerifierPanel, RunComparisonPanel } from './CompareAndVerifyPanel';

type GovTab = 'approvals' | 'reports' | 'compare' | 'verify' | 'audit';

interface GovernanceReportTabProps {
  runs: AssessmentRun[];
  activeRunId: string | null;
  onSelectRun: (id: string) => void;
  findings: SecurityFinding[];
  recommendations: DefensiveRecommendation[];
  onDecideRecommendation: (
    recId: string,
    decision: Exclude<ApprovalStatus, 'pending_approval'>,
    reviewer: string,
    note: string
  ) => void;
  auditEntries: AuditEntry[];
  chainCheck: { valid: boolean; count: number; message: string } | null;
  onVerifyChain: () => void;
}

const SEVERITY_COLORS: Record<FindingSeverity, string> = {
  Critical: '#f87171',
  High: '#fbbf24',
  Medium: '#fde68a',
  Low: '#34d399',
  Info: '#6e8377',
};

const SEVERITY_TEXT: Record<FindingSeverity, string> = {
  Critical: 'text-red-400 font-semibold',
  High: 'text-amber-300 font-semibold',
  Medium: 'text-amber-200',
  Low: 'text-emerald-300',
  Info: 'text-[#9FB0A6]',
};

const APPROVAL_TEXT: Record<ApprovalStatus, string> = {
  pending_approval: 'text-amber-300',
  approved: 'text-emerald-400',
  rejected: 'text-red-400',
  deferred: 'text-[#9FB0A6]',
};


export function GovernanceReportTab({
  runs,
  activeRunId,
  onSelectRun,
  findings,
  recommendations,
  onDecideRecommendation,
  auditEntries,
  chainCheck,
  onVerifyChain,
}: GovernanceReportTabProps) {
  const [subTab, setSubTab] = useState<GovTab>('approvals');
  const [severityFilter, setSeverityFilter] = useState<'All' | FindingSeverity>('All');
  const [reviewer, setReviewer] = useState('DRACO10101');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [copiedReport, setCopiedReport] = useState(false);
  const [previewFormat, setPreviewFormat] = useState<'markdown' | 'json'>('markdown');
  const [jsonEvidencePreview, setJsonEvidencePreview] = useState('');
  const [exportingJson, setExportingJson] = useState(false);
  const printFrameRef = useRef<HTMLIFrameElement>(null);

  const activeRun =
    runs.find((r) => r.id === activeRunId) ?? runs[0] ?? null;

  const runFindings = useMemo(
    () =>
      activeRun
        ? findings.filter((f) => f.assessmentId === activeRun.id)
        : [],
    [findings, activeRun]
  );

  const visibleFindings = useMemo(
    () =>
      severityFilter === 'All'
        ? runFindings
        : runFindings.filter((f) => f.severity === severityFilter),
    [runFindings, severityFilter]
  );

  const runRecommendations = useMemo(
    () =>
      activeRun
        ? recommendations.filter((r) => r.assessmentId === activeRun.id)
        : [],
    [recommendations, activeRun]
  );

  const chartData = useMemo(() => {
    const counts = activeRun?.severityCounts ?? {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
      Info: 0,
    };
    return (['Critical', 'High', 'Medium', 'Low'] as FindingSeverity[]).map(
      (sev) => ({
        name: sev,
        count: counts[sev],
        color: SEVERITY_COLORS[sev],
      })
    );
  }, [activeRun]);

  const chainLabel = chainCheck
    ? chainCheck.message
    : `${auditEntries.length} entry/entries recorded (click Verify Chain)`;

  const markdownReport = useMemo(() => {
    if (!activeRun) return '';
    return generateDefenceMarkdownReport({
      run: activeRun,
      findings: runFindings,
      recommendations: runRecommendations,
      chainStatus: chainLabel,
    });
  }, [activeRun, runFindings, runRecommendations, chainLabel]);

  const htmlReport = useMemo(() => {
    if (!activeRun) return '';
    return generateDefenceHtmlReport({
      run: activeRun,
      findings: runFindings,
      recommendations: runRecommendations,
      chainStatus: chainLabel,
    });
  }, [activeRun, runFindings, runRecommendations, chainLabel]);

  useEffect(() => {
    if (subTab !== 'reports' || previewFormat !== 'json' || !activeRun) {
      return;
    }
    let cancelled = false;
    setJsonEvidencePreview('');
    void generateAssessmentEvidenceJson({
      run: activeRun,
      findings: runFindings,
      recommendations: runRecommendations,
      auditEntries,
    }).then((formatted) => {
      if (!cancelled) {
        setJsonEvidencePreview(formatted);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [subTab, previewFormat, activeRun, runFindings, runRecommendations, auditEntries]);

  const handleCopyReport = async () => {
    if (!activeRun) return;
    const text =
      previewFormat === 'json'
        ? await generateAssessmentEvidenceJson({
            run: activeRun,
            findings: runFindings,
            recommendations: runRecommendations,
            auditEntries,
          })
        : markdownReport;
    if (!text) return;
    if (previewFormat === 'json') {
      setJsonEvidencePreview(text);
    }
    if (await copyTextToClipboard(text)) {
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1600);
    }
  };

  const handleDownloadAssessmentEvidence = async () => {
    if (!activeRun || exportingJson) return;
    setExportingJson(true);
    try {
      const formatted = await generateAssessmentEvidenceJson({
        run: activeRun,
        findings: runFindings,
        recommendations: runRecommendations,
        auditEntries,
      });
      setJsonEvidencePreview(formatted);
      downloadText(
        `draco-evidence-${sanitizeEvidenceId(activeRun.id)}.json`,
        formatted,
        'application/json;charset=utf-8'
      );
    } finally {
      setExportingJson(false);
    }
  };

  const handleDownloadWorkspaceEvidence = async () => {
    if (exportingJson) return;
    setExportingJson(true);
    try {
      const formatted = await generateWorkspaceEvidenceJson({
        runs,
        findings,
        recommendations,
        auditEntries,
      });
      downloadText(
        `draco-evidence-bundle-${todayIsoDate()}.json`,
        formatted,
        'application/json;charset=utf-8'
      );
    } finally {
      setExportingJson(false);
    }
  };

  const handlePrintPdf = () => {
    if (!htmlReport || !printFrameRef.current) return;
    const frame = printFrameRef.current;
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    };
    frame.srcdoc = htmlReport;
  };

  const handleDecision = (
    recId: string,
    decision: Exclude<ApprovalStatus, 'pending_approval'>
  ) => {
    onDecideRecommendation(
      recId,
      decision,
      reviewer.trim() || 'DRACO10101',
      reviewNotes[recId] ?? ''
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-[#121815] border border-[#233029] rounded-lg"
          role="tablist"
          aria-label="Governance sections"
        >
          {[
            { id: 'approvals' as GovTab, label: 'Risk & Approval Gate' },
            { id: 'reports' as GovTab, label: 'Report Generator' },
            { id: 'compare' as GovTab, label: 'Compare Runs' },
            { id: 'verify' as GovTab, label: 'Verify Evidence' },
            { id: 'audit' as GovTab, label: 'Audit Trail' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subTab === tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {runs.length > 0 && subTab !== 'audit' && subTab !== 'compare' && subTab !== 'verify' && (
          <label className="flex items-center gap-2 text-xs text-[#9FB0A6]">
            <span>Assessment:</span>
            <select
              value={activeRun?.id ?? ''}
              onChange={(e) => onSelectRun(e.target.value)}
              className="px-3 py-1.5 font-mono text-xs bg-[#121815] border border-[#233029] rounded-lg text-[#EEF4F0]"
            >
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.target} · {r.mode} · {r.status}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {subTab === 'approvals' && (
        <>
          {!activeRun ? (
            <div className="bg-[#121815] border border-[#233029] rounded-xl p-8 text-center text-sm text-[#9FB0A6]">
              No assessment runs recorded yet. Open Pipeline &amp; Run or Scope &amp; Modules to execute an authorised check.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <section className="lg:col-span-5 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-mono text-emerald-400">
                      {activeRun.id} · {activeRun.mode} ·{' '}
                      {activeRun.authorizationRef || 'No authorisation'}
                    </div>
                    <h2 className="text-lg font-bold text-[#EEF4F0]">
                      {activeRun.target}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#C4D3CA] leading-relaxed">
                      {activeRun.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#233029] flex items-baseline justify-between gap-4">
                    <div>
                      <div className="text-xs text-[#9FB0A6]">
                        Weighted Risk Score
                      </div>
                      <div className="text-3xl font-bold font-mono tabular-nums text-[#EEF4F0] mt-0.5">
                        {activeRun.riskScore}
                        <span className="text-sm font-normal text-[#6E8377]">
                          {' '}
                          / 100
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-[#9FB0A6]">Priority Tier</div>
                      <div className={`text-base font-bold mt-0.5 ${SEVERITY_TEXT[activeRun.riskTier]}`}>
                        {activeRun.riskTier}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-[#6E8377]">
                      Formula: Critical ×30 + High ×18 + Medium ×10 + Low ×4 + Info ×1, capped at 100.
                    </p>
                    <button
                      type="button"
                      disabled={exportingJson}
                      onClick={() => void handleDownloadAssessmentEvidence()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>{exportingJson ? 'Exporting...' : 'Export JSON Evidence'}</span>
                    </button>
                  </div>
                </section>

                <section className="lg:col-span-7 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6">
                  <h2 className="text-sm font-bold text-[#EEF4F0] mb-3">
                    Findings by Severity
                  </h2>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 12, bottom: 4 }}
                      >
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          stroke="#6E8377"
                          fontSize={11}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          stroke="#9FB0A6"
                          fontSize={12}
                          width={64}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0B0F0D',
                            borderColor: '#233029',
                            color: '#EEF4F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                          {chartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              </div>

              <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#233029]">
                  <div>
                    <h2 className="text-base font-bold text-[#EEF4F0]">
                      Human Approval Gate ({runRecommendations.length})
                    </h2>
                    <p className="text-xs text-[#9FB0A6] mt-0.5">
                      Agents never apply changes autonomously. Review each remediation and rollback step before recording a decision.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#9FB0A6]">
                    <span>Reviewer:</span>
                    <input
                      type="text"
                      value={reviewer}
                      onChange={(e) => setReviewer(e.target.value)}
                      className="w-36 px-2.5 py-1.5 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
                    />
                  </label>
                </div>

                {runRecommendations.length === 0 ? (
                  <p className="text-xs text-[#9FB0A6]">
                    No state-changing recommendations queued for this run.
                  </p>
                ) : (
                  <div className="divide-y divide-[#233029]">
                    {runRecommendations.map((rec) => (
                      <div key={rec.id} className="py-4 first:pt-0 space-y-2.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#EEF4F0]">
                            {rec.title}
                          </h3>
                          <span className={`text-xs font-mono ${APPROVAL_TEXT[rec.status]}`}>
                            {rec.status.replace('_', ' ')}
                            {rec.reviewer ? ` · ${rec.reviewer}` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-[#C4D3CA] leading-relaxed">
                          <span className="text-[#9FB0A6] font-semibold">Action: </span>
                          {rec.actionSteps}
                        </p>
                        <p className="text-xs text-[#9FB0A6] leading-relaxed">
                          <span className="font-semibold">Rollback: </span>
                          {rec.rollbackSteps} · Impact: {rec.impact}
                        </p>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={reviewNotes[rec.id] ?? rec.reviewNote}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({
                                ...prev,
                                [rec.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional approval rationale (e.g. backup verified)..."
                            aria-label={`Review note for ${rec.title}`}
                            className="flex-1 px-3 py-1.5 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDecision(rec.id, 'approved')}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecision(rec.id, 'deferred')}
                              className="px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
                            >
                              Defer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecision(rec.id, 'rejected')}
                              className="px-3 py-1.5 text-xs font-medium text-red-300 bg-[#0B0F0D] border border-[#233029] hover:border-red-500/40 rounded-lg whitespace-nowrap cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#233029]">
                  <h2 className="text-base font-bold text-[#EEF4F0]">
                    Prioritised Findings ({visibleFindings.length})
                  </h2>
                  <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg">
                    {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map(
                      (sev) => (
                        <button
                          key={sev}
                          type="button"
                          onClick={() => setSeverityFilter(sev)}
                          className={`px-2.5 py-1 text-xs rounded-md cursor-pointer ${
                            severityFilter === sev
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                          }`}
                        >
                          {sev}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {visibleFindings.length === 0 ? (
                  <p className="text-xs text-[#9FB0A6]">
                    No findings match the selected severity filter.
                  </p>
                ) : (
                  <div className="divide-y divide-[#233029]">
                    {visibleFindings.map((f) => (
                      <div key={f.id} className="py-3 first:pt-0 space-y-1">
                        <div className="text-xs text-[#9FB0A6]">
                          <span className={SEVERITY_TEXT[f.severity]}>
                            {f.severity}
                          </span>{' '}
                          · {f.agent} · {f.category}
                        </div>
                        <div className="text-sm font-semibold text-[#EEF4F0]">
                          {f.title}
                        </div>
                        <p className="text-xs text-[#C4D3CA]">{f.detail}</p>
                        {f.evidence && (
                          <p className="text-xs font-mono text-emerald-300/90 break-words">
                            {f.evidence}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {subTab === 'reports' && (
        <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
          {!activeRun ? (
            <p className="text-sm text-[#9FB0A6]">
              Run an assessment first to generate Markdown, HTML, JSON evidence, and print-ready PDF reports.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#233029]">
                <div>
                  <h2 className="text-base font-bold text-[#EEF4F0]">
                    Security Report Generator
                  </h2>
                  <p className="text-xs text-[#9FB0A6] mt-0.5">
                    HTML exports escape all log/config text with a script-free CSP; JSON evidence bundles include a SHA-256 payload digest and verified audit logs.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyReport()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{previewFormat === 'json' ? 'Copy JSON' : 'Copy Markdown'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadText(
                        `draco-report-${sanitizeEvidenceId(activeRun.id)}.md`,
                        markdownReport,
                        'text/markdown;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download Markdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadText(
                        `draco-report-${sanitizeEvidenceId(activeRun.id)}.html`,
                        htmlReport,
                        'text/html;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Download HTML</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingJson}
                    onClick={() => void handleDownloadAssessmentEvidence()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>{exportingJson ? 'Exporting...' : 'Download JSON Evidence'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Print / PDF</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg"
                  role="tablist"
                  aria-label="Report preview format"
                >
                  {[
                    { id: 'markdown' as const, label: 'Markdown' },
                    { id: 'json' as const, label: 'JSON Evidence' },
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      role="tab"
                      aria-selected={previewFormat === fmt.id}
                      onClick={() => setPreviewFormat(fmt.id)}
                      className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap cursor-pointer ${
                        previewFormat === fmt.id
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
                {previewFormat === 'json' && (
                  <span className="text-[11px] font-mono text-[#6E8377]">
                    draco-evidence-{sanitizeEvidenceId(activeRun.id)}.json
                  </span>
                )}
              </div>

              <pre className="p-4 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-xs text-[#D1DCD5] whitespace-pre-wrap overflow-x-auto max-h-[540px] leading-relaxed">
                {previewFormat === 'json'
                  ? jsonEvidencePreview || 'Preparing formatted JSON evidence...'
                  : markdownReport}
              </pre>
            </>
          )}
          <iframe
            ref={printFrameRef}
            title="Report print preview"
            sandbox="allow-same-origin allow-modals"
            className="hidden"
            aria-hidden="true"
          />
        </section>
      )}

      {subTab === 'audit' && (
        <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#233029]">
            <div>
              <h2 className="text-base font-bold text-[#EEF4F0]">
                SHA-256 Hash-Chained Audit Trail
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Append-only record of every scope check, assessment run, and human approval decision.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onVerifyChain}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Verify Chain</span>
              </button>
              <button
                type="button"
                disabled={exportingJson}
                onClick={() => void handleDownloadWorkspaceEvidence()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>{exportingJson ? 'Exporting...' : 'Export Evidence JSON'}</span>
              </button>
            </div>
          </div>

          {chainCheck && (
            <div
              role="status"
              className={`flex items-center gap-2 text-xs font-medium ${
                chainCheck.valid ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {chainCheck.valid ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{chainCheck.message}</span>
            </div>
          )}

          {auditEntries.length === 0 ? (
            <p className="text-xs text-[#9FB0A6]">
              No audit entries recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#233029] text-[#9FB0A6]">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    <th className="py-2 pr-3 font-semibold">Timestamp (UTC)</th>
                    <th className="py-2 pr-3 font-semibold">Actor</th>
                    <th className="py-2 pr-3 font-semibold">Action · Outcome</th>
                    <th className="py-2 pr-3 font-semibold">Target &amp; Details</th>
                    <th className="py-2 font-semibold">Entry Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#233029]">
                  {[...auditEntries].reverse().map((entry) => (
                    <tr key={entry.seq} className="align-top">
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[#6E8377]">
                        {entry.seq}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[#9FB0A6] whitespace-nowrap">
                        {entry.timestamp.replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="py-2.5 pr-3 text-[#EEF4F0] whitespace-nowrap">
                        {entry.actor}
                      </td>
                      <td
                        className={`py-2.5 pr-3 font-mono whitespace-nowrap ${
                          entry.outcome === 'DENIED' || entry.outcome === 'REJECTED'
                            ? 'text-red-400'
                            : entry.outcome === 'ALLOWED' ||
                                entry.outcome === 'APPROVED' ||
                                entry.outcome === 'OK'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {entry.action} · {entry.outcome}
                      </td>
                      <td className="py-2.5 pr-3 text-[#C4D3CA]">
                        <span className="font-mono text-[#EEF4F0]">
                          {entry.target}
                        </span>{' '}
                        — {entry.details}
                      </td>
                      <td className="py-2.5 font-mono text-[#6E8377] whitespace-nowrap">
                        {entry.entryHash.slice(0, 14)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {subTab === 'compare' && (
        <RunComparisonPanel runs={runs} findings={findings} />
      )}

      {subTab === 'verify' && <EvidenceVerifierPanel />}
    </div>
  );
}
