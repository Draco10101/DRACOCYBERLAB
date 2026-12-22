import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Copy,
  FileSearch,
  GitCompareArrows,
  Upload,
  XCircle,
} from 'lucide-react';
import { AssessmentRun, FindingSeverity, SecurityFinding } from '../../types/defence';
import { copyTextToClipboard } from '../../utils/browserHelpers';
import {
  compareAssessmentRuns,
  formatRunDiffSummary,
  MAX_VERIFY_BYTES,
  VerificationResult,
  verifyExportedJsonDocument,
} from '../../utils/evidenceTools';

interface RunComparisonPanelProps {
  runs: AssessmentRun[];
  findings: SecurityFinding[];
}

const SEVERITY_TEXT: Record<FindingSeverity, string> = {
  Critical: 'text-red-400 font-semibold',
  High: 'text-amber-300 font-semibold',
  Medium: 'text-amber-200',
  Low: 'text-emerald-300',
  Info: 'text-[#9FB0A6]',
};

const SEVERITIES: FindingSeverity[] = ['Critical', 'High', 'Medium', 'Low', 'Info'];
const FILTER_SEVERITIES: Array<'All' | Exclude<FindingSeverity, 'Info'>> = [
  'All',
  'Critical',
  'High',
  'Medium',
  'Low',
];

type SeverityFilter = (typeof FILTER_SEVERITIES)[number];

const FILTER_ACTIVE_STYLE: Record<SeverityFilter, string> = {
  All: 'bg-emerald-600 text-white border-emerald-600',
  Critical: 'bg-red-500/20 text-red-300 border-red-500/50',
  High: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
  Medium: 'bg-amber-300/15 text-amber-200 border-amber-300/40',
  Low: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
};

function formatRunDate(iso: string): string {
  return iso.replace('T', ' ').slice(0, 16);
}

function runOptionLabel(r: AssessmentRun): string {
  return `${r.target} · ${r.riskScore}/100 · ${formatRunDate(r.createdAt)}`;
}

function runTotalFindings(r: AssessmentRun): number {
  return (
    r.severityCounts.Critical +
    r.severityCounts.High +
    r.severityCounts.Medium +
    r.severityCounts.Low +
    r.severityCounts.Info
  );
}

export function RunComparisonPanel({ runs, findings }: RunComparisonPanelProps) {
  const defaultPair = useMemo(() => {
    if (runs.length < 2) return { base: '', comp: '' };
    const latest = runs[0];
    const sameTargetOlder = runs.find(
      (r, idx) => idx > 0 && r.target === latest.target
    );
    return {
      comp: latest.id,
      base: (sameTargetOlder ?? runs[1]).id,
    };
  }, [runs]);

  const [baselineId, setBaselineId] = useState(defaultPair.base);
  const [comparisonId, setComparisonId] = useState(defaultPair.comp);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('All');
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [copiedDiff, setCopiedDiff] = useState(false);

  const resolvedBaseline =
    runs.find((r) => r.id === baselineId) ??
    runs.find((r) => r.id === defaultPair.base) ??
    runs[1] ??
    null;
  const resolvedComparison =
    runs.find((r) => r.id === comparisonId) ??
    runs.find((r) => r.id === defaultPair.comp) ??
    runs[0] ??
    null;

  const diff = useMemo(() => {
    if (!resolvedBaseline || !resolvedComparison) return null;
    return compareAssessmentRuns(resolvedBaseline, resolvedComparison, findings);
  }, [resolvedBaseline, resolvedComparison, findings]);

  const filteredAdded = useMemo(
    () =>
      diff
        ? severityFilter === 'All'
          ? diff.added
          : diff.added.filter((f) => f.severity === severityFilter)
        : [],
    [diff, severityFilter]
  );

  const filteredFixed = useMemo(
    () =>
      diff
        ? severityFilter === 'All'
          ? diff.fixed
          : diff.fixed.filter((f) => f.severity === severityFilter)
        : [],
    [diff, severityFilter]
  );

  const filteredUnchanged = useMemo(
    () =>
      diff
        ? severityFilter === 'All'
          ? diff.unchanged
          : diff.unchanged.filter((f) => f.severity === severityFilter)
        : [],
    [diff, severityFilter]
  );

  const filterCounts = useMemo(() => {
    const counts: Record<SeverityFilter, number> = {
      All: 0,
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    };
    if (!diff) return counts;
    const all = [...diff.added, ...diff.fixed, ...diff.unchanged];
    counts.All = all.length;
    for (const f of all) {
      if (
        f.severity === 'Critical' ||
        f.severity === 'High' ||
        f.severity === 'Medium' ||
        f.severity === 'Low'
      ) {
        counts[f.severity] += 1;
      }
    }
    return counts;
  }, [diff]);

  const resolvedVulnCount = useMemo(
    () => filteredFixed.filter((f) => f.agent === 'Vulnerability Intelligence').length,
    [filteredFixed]
  );

  const newVulnCount = useMemo(
    () => filteredAdded.filter((f) => f.agent === 'Vulnerability Intelligence').length,
    [filteredAdded]
  );

  const handleSwap = () => {
    if (!resolvedBaseline || !resolvedComparison) return;
    setBaselineId(resolvedComparison.id);
    setComparisonId(resolvedBaseline.id);
  };

  const handleCopyDiff = async () => {
    if (!diff) return;
    if (await copyTextToClipboard(formatRunDiffSummary(diff))) {
      setCopiedDiff(true);
      setTimeout(() => setCopiedDiff(false), 1600);
    }
  };

  return (
    <div className="space-y-5">
      <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#233029]">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-[#EEF4F0] flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Side-by-Side Run Comparison</span>
            </h2>
            <p className="text-xs text-[#9FB0A6]">
              Compare any two assessment snapshots to highlight newly introduced findings and resolved vulnerabilities.
            </p>
          </div>
          {diff && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSwap}
                disabled={runs.length < 2}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Swap</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyDiff()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                {copiedDiff ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {runs.length < 2 || !diff || !resolvedBaseline || !resolvedComparison ? (
          <div className="py-6 text-xs text-[#9FB0A6] leading-relaxed">
            At least two saved assessment runs are required to compare changes side-by-side. Run another assessment in <strong className="text-[#EEF4F0]">Pipeline</strong> or <strong className="text-[#EEF4F0]">Scope &amp; Modules</strong>, then return to this sub-tab to inspect newly introduced findings and resolved vulnerabilities.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-4 space-y-3">
                <label className="block space-y-1 text-xs text-[#9FB0A6]">
                  <span className="font-medium text-[#C4D3CA]">Baseline Run (Before)</span>
                  <select
                    value={resolvedBaseline.id}
                    onChange={(e) => setBaselineId(e.target.value)}
                    className="w-full px-3 py-2 font-mono text-xs bg-[#121815] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                  >
                    {runs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {runOptionLabel(r)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono text-[#9FB0A6]">
                    {resolvedBaseline.target} · {resolvedBaseline.mode} · {formatRunDate(resolvedBaseline.createdAt)}
                  </span>
                  <span className="font-mono font-bold text-[#EEF4F0] tabular-nums">
                    {resolvedBaseline.riskScore}/100 ({resolvedBaseline.riskTier})
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[#9FB0A6]">
                  <span>Total: {runTotalFindings(resolvedBaseline)}</span>
                  {SEVERITIES.map((sev) => (
                    <span key={sev}>
                      {sev[0]}:{resolvedBaseline.severityCounts[sev]}
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-4 space-y-3">
                <label className="block space-y-1 text-xs text-[#9FB0A6]">
                  <span className="font-medium text-[#C4D3CA]">Comparison Run (After)</span>
                  <select
                    value={resolvedComparison.id}
                    onChange={(e) => setComparisonId(e.target.value)}
                    className="w-full px-3 py-2 font-mono text-xs bg-[#121815] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                  >
                    {runs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {runOptionLabel(r)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono text-[#9FB0A6]">
                    {resolvedComparison.target} · {resolvedComparison.mode} · {formatRunDate(resolvedComparison.createdAt)}
                  </span>
                  <span className="font-mono font-bold text-[#EEF4F0] tabular-nums">
                    {resolvedComparison.riskScore}/100 ({resolvedComparison.riskTier})
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[#9FB0A6]">
                  <span>Total: {runTotalFindings(resolvedComparison)}</span>
                  {SEVERITIES.map((sev) => {
                    const d = diff.severityDeltas[sev];
                    return (
                      <span key={sev}>
                        {sev[0]}:{resolvedComparison.severityCounts[sev]}
                        {d !== 0 && (
                          <span className={d > 0 ? 'text-red-400' : 'text-emerald-400'}>
                            ({d > 0 ? `+${d}` : d})
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {resolvedBaseline.id === resolvedComparison.id && (
              <p className="text-xs text-amber-300">
                Both selectors point to the same assessment run. Pick two different runs to view changes.
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#233029] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#233029] bg-[#0B0F0D]">
              <div className="px-4 py-3">
                <div className="text-[11px] text-[#9FB0A6]">Risk Score Delta</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    diff.riskDelta > 0
                      ? 'text-red-400'
                      : diff.riskDelta < 0
                        ? 'text-emerald-400'
                        : 'text-[#EEF4F0]'
                  }`}
                >
                  {diff.riskDelta > 0 ? `+${diff.riskDelta}` : diff.riskDelta}
                </div>
              </div>
              <div className="px-4 py-3">
                <div className="text-[11px] text-[#9FB0A6]">Newly Introduced</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    filteredAdded.length > 0 ? 'text-amber-300' : 'text-[#EEF4F0]'
                  }`}
                >
                  {filteredAdded.length}
                  {severityFilter !== 'All' && (
                    <span className="text-xs font-normal text-[#6E8377]">
                      {' '}/ {diff.added.length}
                    </span>
                  )}
                </div>
                {newVulnCount > 0 && (
                  <div className="text-[11px] text-[#9FB0A6] tabular-nums">
                    {newVulnCount} vuln match(es)
                  </div>
                )}
              </div>
              <div className="px-4 py-3">
                <div className="text-[11px] text-[#9FB0A6]">Resolved</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    filteredFixed.length > 0 ? 'text-emerald-400' : 'text-[#EEF4F0]'
                  }`}
                >
                  {filteredFixed.length}
                  {severityFilter !== 'All' && (
                    <span className="text-xs font-normal text-[#6E8377]">
                      {' '}/ {diff.fixed.length}
                    </span>
                  )}
                </div>
                {resolvedVulnCount > 0 && (
                  <div className="text-[11px] text-[#9FB0A6] tabular-nums">
                    {resolvedVulnCount} vuln resolved
                  </div>
                )}
              </div>
              <div className="px-4 py-3">
                <div className="text-[11px] text-[#9FB0A6]">Unchanged</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#C4D3CA] mt-0.5">
                  {filteredUnchanged.length}
                  {severityFilter !== 'All' && (
                    <span className="text-xs font-normal text-[#6E8377]">
                      {' '}/ {diff.unchanged.length}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#9FB0A6]">Filter by severity</span>
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Filter comparison findings by severity"
              >
                {FILTER_SEVERITIES.map((sev) => {
                  const active = severityFilter === sev;
                  return (
                    <button
                      key={sev}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSeverityFilter(sev)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                        active
                          ? FILTER_ACTIVE_STYLE[sev]
                          : 'bg-[#0B0F0D] border-[#233029] text-[#9FB0A6] hover:text-[#EEF4F0] hover:border-[#35483D]'
                      }`}
                    >
                      {sev}{' '}
                      <span className="font-mono text-[11px] opacity-85">
                        ({filterCounts[sev]})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              <div className="bg-[#0B0F0D] border border-amber-500/30 rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#233029]">
                  <h3 className="text-sm font-bold text-amber-300">
                    Newly Introduced Findings
                  </h3>
                  <span className="font-mono text-xs text-amber-300 tabular-nums">
                    {filteredAdded.length}
                  </span>
                </div>
                {filteredAdded.length === 0 ? (
                  <p className="text-xs text-[#9FB0A6] py-4 leading-relaxed">
                    {severityFilter === 'All'
                      ? 'No newly introduced findings between these two runs.'
                      : `No newly introduced ${severityFilter} findings between these two runs.`}
                  </p>
                ) : (
                  <ul className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {filteredAdded.map((finding) => {
                      const isVuln = finding.agent === 'Vulnerability Intelligence';
                      return (
                        <li
                          key={finding.id}
                          className="pb-3 border-b border-[#233029] last:border-b-0 last:pb-0 space-y-1 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`font-mono text-[11px] ${SEVERITY_TEXT[finding.severity]}`}>
                              {finding.severity}
                            </span>
                            <span className="font-semibold text-[#EEF4F0]">
                              {finding.title}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#9FB0A6]">
                            {isVuln ? 'Vulnerability · ' : ''}
                            {finding.agent} · {finding.category}
                          </div>
                          <p className="text-[11px] text-[#C4D3CA] leading-relaxed">
                            {finding.remediation}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="bg-[#0B0F0D] border border-emerald-500/30 rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#233029]">
                  <h3 className="text-sm font-bold text-emerald-400">
                    Resolved Vulnerabilities &amp; Findings
                  </h3>
                  <span className="font-mono text-xs text-emerald-400 tabular-nums">
                    {filteredFixed.length}
                  </span>
                </div>
                {filteredFixed.length === 0 ? (
                  <p className="text-xs text-[#9FB0A6] py-4 leading-relaxed">
                    {severityFilter === 'All'
                      ? 'No findings from the baseline run were resolved in the comparison run.'
                      : `No ${severityFilter} findings from the baseline run were resolved in the comparison run.`}
                  </p>
                ) : (
                  <ul className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {filteredFixed.map((finding) => {
                      const isVuln = finding.agent === 'Vulnerability Intelligence';
                      return (
                        <li
                          key={finding.id}
                          className="pb-3 border-b border-[#233029] last:border-b-0 last:pb-0 space-y-1 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`font-mono text-[11px] ${SEVERITY_TEXT[finding.severity]}`}>
                              {finding.severity}
                            </span>
                            <span className="font-semibold text-[#EEF4F0]">
                              {finding.title}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#9FB0A6]">
                            {isVuln ? 'Vulnerability resolved · ' : ''}
                            {finding.agent} · {finding.category}
                          </div>
                          {finding.detail && (
                            <p className="text-[11px] text-[#9FB0A6] leading-relaxed">
                              Previous detail: {finding.detail}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div className="border-t border-[#233029] pt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#C4D3CA]">
                  Unchanged Findings{' '}
                  <span className="font-mono text-[#9FB0A6] tabular-nums">
                    ({filteredUnchanged.length})
                  </span>
                </span>
                {filteredUnchanged.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowUnchanged((v) => !v)}
                    className="text-xs text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    {showUnchanged ? 'Hide' : 'Show'}
                  </button>
                )}
              </div>
              {showUnchanged && filteredUnchanged.length > 0 && (
                <div className="divide-y divide-[#233029] bg-[#0B0F0D] border border-[#233029] rounded-lg px-4 max-h-64 overflow-y-auto">
                  {filteredUnchanged.map((finding) => (
                    <div key={finding.id} className="py-2.5 text-xs space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-mono text-[11px] ${SEVERITY_TEXT[finding.severity]}`}>
                          {finding.severity}
                        </span>
                        <span className="text-[#EEF4F0] font-medium">{finding.title}</span>
                      </div>
                      <div className="text-[11px] text-[#9FB0A6]">
                        {finding.agent} · {finding.category}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function EvidenceVerifierPanel() {
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyFilename, setVerifyFilename] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerificationResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runVerification = async (raw: string, label?: string) => {
    setVerifying(true);
    try {
      const result = await verifyExportedJsonDocument(raw);
      setVerifyResult(result);
      if (label !== undefined) setVerifyFilename(label);
    } finally {
      setVerifying(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_VERIFY_BYTES) {
      setVerifyFilename(file.name);
      setVerifyInput('');
      setVerifyResult({
        status: 'failed',
        schemaVersion: 'Unknown',
        exportType: 'Unknown',
        exportedAt: '—',
        algorithm: '—',
        declaredDigest: '—',
        computedDigest: '—',
        digestMatch: false,
        auditStatus: 'not_applicable',
        auditMessage: 'Not evaluated.',
        summaryLines: [],
        issues: ['File exceeds the 5 MB verification safety limit.'],
      });
      return;
    }
    const text = await file.text();
    setVerifyInput(text);
    setVerifyFilename(file.name);
    await runVerification(text, file.name);
  };

  return (
    <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#233029]">
        <div className="space-y-0.5">
          <h2 className="text-base font-bold text-[#EEF4F0] flex items-center gap-2">
            <FileSearch className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Offline Evidence &amp; Triage Digest Verifier</span>
          </h2>
          <p className="text-xs text-[#9FB0A6]">
            Upload or paste an exported evidence or triage session JSON file to verify its SHA-256 digest and audit hashes locally.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Upload JSON</span>
          </button>
        </div>
      </div>

      <textarea
        value={verifyInput}
        onChange={(e) => setVerifyInput(e.target.value)}
        rows={7}
        placeholder="Paste draco-evidence-*.json or draco-triage-*.json contents here (up to 5 MB)..."
        aria-label="Exported JSON file contents to verify"
        className="w-full px-3 py-2 font-mono text-[11px] leading-relaxed bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg text-[#EEF4F0] placeholder:text-[#6E8377] focus:outline-none resize-y"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!verifyInput.trim() || verifying}
            onClick={() => void runVerification(verifyInput)}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            {verifying ? 'Verifying...' : 'Verify Digest'}
          </button>
          {(verifyInput || verifyResult) && (
            <button
              type="button"
              onClick={() => {
                setVerifyInput('');
                setVerifyFilename('');
                setVerifyResult(null);
              }}
              className="px-3 py-2 text-xs font-medium text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] hover:text-[#EEF4F0] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        {verifyFilename && (
          <span className="font-mono text-[11px] text-[#9FB0A6] truncate max-w-xs">
            {verifyFilename}
          </span>
        )}
      </div>

      {verifyResult && (
        <div
          role="status"
          className={`p-4 rounded-lg border space-y-2.5 text-xs ${
            verifyResult.status === 'verified'
              ? 'bg-[#0B0F0D] border-emerald-500/40'
              : 'bg-[#0B0F0D] border-red-500/40'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {verifyResult.status === 'verified' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="text-emerald-300">Verified — Integrity digest matches</span>
              </>
            ) : verifyResult.status === 'unsupported' ? (
              <>
                <XCircle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span className="text-amber-300">Unsupported JSON format</span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                <span className="text-red-300">Verification failed — Possible tampering or invalid file</span>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[11px] text-[#C4D3CA] font-mono">
            <div>Schema: {verifyResult.schemaVersion}</div>
            <div>Type: {verifyResult.exportType}</div>
            <div>Exported: {verifyResult.exportedAt}</div>
            <div>Algorithm: {verifyResult.algorithm}</div>
            <div className="sm:col-span-2 truncate">
              Declared:   {verifyResult.declaredDigest}
            </div>
            <div className="sm:col-span-2 truncate">
              Computed:   {verifyResult.computedDigest}
            </div>
          </div>

          {verifyResult.auditStatus !== 'not_applicable' && (
            <div
              className={`text-[11px] ${
                verifyResult.auditStatus === 'verified'
                  ? 'text-emerald-300'
                  : 'text-red-300'
              }`}
            >
              Audit check: {verifyResult.auditMessage}
            </div>
          )}

          {verifyResult.summaryLines.length > 0 && (
            <div className="pt-2 border-t border-[#233029] space-y-0.5 text-[11px] text-[#9FB0A6]">
              {verifyResult.summaryLines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
          )}

          {verifyResult.issues.length > 0 && (
            <div className="pt-2 border-t border-[#233029] space-y-0.5 text-[11px] text-red-300">
              {verifyResult.issues.map((issue) => (
                <div key={issue}>{issue}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
