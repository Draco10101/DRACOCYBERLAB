import {
  AssessmentRun,
  AuditEntry,
  FindingSeverity,
  SecurityFinding,
} from '../types/defence';
import {
  canonicalJson,
  digestHex,
  EVIDENCE_SCHEMA_VERSION,
  verifyAuditChain,
} from './defenceEngine';
import { TRIAGE_EXPORT_SCHEMA_VERSION } from './localBridge';

export const MAX_VERIFY_BYTES = 5 * 1024 * 1024;

const SEVERITIES: FindingSeverity[] = ['Critical', 'High', 'Medium', 'Low', 'Info'];

export interface RunComparisonResult {
  baseline: AssessmentRun;
  comparison: AssessmentRun;
  riskDelta: number;
  severityDeltas: Record<FindingSeverity, number>;
  added: SecurityFinding[];
  fixed: SecurityFinding[];
  unchanged: SecurityFinding[];
}

function findingFingerprint(f: SecurityFinding): string {
  return `${f.agent}|${f.category}|${f.title.trim().toLowerCase()}`;
}

export function compareAssessmentRuns(
  baseline: AssessmentRun,
  comparison: AssessmentRun,
  allFindings: SecurityFinding[]
): RunComparisonResult {
  const baseMap = new Map<string, SecurityFinding>();
  for (const f of allFindings) {
    if (f.assessmentId === baseline.id) {
      baseMap.set(findingFingerprint(f), f);
    }
  }

  const compMap = new Map<string, SecurityFinding>();
  for (const f of allFindings) {
    if (f.assessmentId === comparison.id) {
      compMap.set(findingFingerprint(f), f);
    }
  }

  const added: SecurityFinding[] = [];
  const unchanged: SecurityFinding[] = [];
  const fixed: SecurityFinding[] = [];

  for (const [fp, f] of compMap) {
    if (baseMap.has(fp)) {
      unchanged.push(f);
    } else {
      added.push(f);
    }
  }
  for (const [fp, f] of baseMap) {
    if (!compMap.has(fp)) {
      fixed.push(f);
    }
  }

  const sevRank: Record<FindingSeverity, number> = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Low: 3,
    Info: 4,
  };
  const bySeverity = (a: SecurityFinding, b: SecurityFinding) =>
    sevRank[a.severity] - sevRank[b.severity] || a.title.localeCompare(b.title);

  added.sort(bySeverity);
  fixed.sort(bySeverity);
  unchanged.sort(bySeverity);

  const severityDeltas = {
    Critical: comparison.severityCounts.Critical - baseline.severityCounts.Critical,
    High: comparison.severityCounts.High - baseline.severityCounts.High,
    Medium: comparison.severityCounts.Medium - baseline.severityCounts.Medium,
    Low: comparison.severityCounts.Low - baseline.severityCounts.Low,
    Info: comparison.severityCounts.Info - baseline.severityCounts.Info,
  };

  return {
    baseline,
    comparison,
    riskDelta: comparison.riskScore - baseline.riskScore,
    severityDeltas,
    added,
    fixed,
    unchanged,
  };
}

export function formatRunDiffSummary(diff: RunComparisonResult): string {
  const deltaSign = diff.riskDelta > 0 ? '+' : '';
  const lines = [
    'DRACO10101 Assessment Comparison Summary',
    `Baseline:   ${diff.baseline.target} (${diff.baseline.id}) · Risk ${diff.baseline.riskScore}/100 (${diff.baseline.riskTier}) · ${diff.baseline.createdAt.slice(0, 19).replace('T', ' ')}`,
    `Comparison: ${diff.comparison.target} (${diff.comparison.id}) · Risk ${diff.comparison.riskScore}/100 (${diff.comparison.riskTier}) · ${diff.comparison.createdAt.slice(0, 19).replace('T', ' ')}`,
    `Risk Delta: ${deltaSign}${diff.riskDelta} | New: ${diff.added.length} | Fixed: ${diff.fixed.length} | Unchanged: ${diff.unchanged.length}`,
    `Severity Deltas: ${SEVERITIES.map((s) => `${s}=${diff.severityDeltas[s] > 0 ? '+' : ''}${diff.severityDeltas[s]}`).join(', ')}`,
  ];

  if (diff.added.length > 0) {
    lines.push('', 'New Findings:');
    diff.added.forEach((f, i) => lines.push(`  ${i + 1}. [${f.severity}] ${f.title}`));
  }
  if (diff.fixed.length > 0) {
    lines.push('', 'Fixed Findings:');
    diff.fixed.forEach((f, i) => lines.push(`  ${i + 1}. [${f.severity}] ${f.title}`));
  }
  return `${lines.join('\n')}\n`;
}

export interface VerificationResult {
  status: 'verified' | 'failed' | 'unsupported';
  schemaVersion: string;
  exportType: string;
  exportedAt: string;
  algorithm: string;
  declaredDigest: string;
  computedDigest: string;
  digestMatch: boolean;
  auditStatus: 'verified' | 'failed' | 'not_applicable';
  auditMessage: string;
  summaryLines: string[];
  issues: string[];
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function normalizeAuditRows(raw: unknown): AuditEntry[] | null {
  if (!Array.isArray(raw)) return null;
  const rows: AuditEntry[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    if (!rec) return null;
    if (
      typeof rec.seq !== 'number' ||
      typeof rec.timestamp !== 'string' ||
      typeof rec.actor !== 'string' ||
      typeof rec.action !== 'string' ||
      typeof rec.target !== 'string' ||
      typeof rec.outcome !== 'string' ||
      typeof rec.details !== 'string' ||
      typeof rec.prev_hash !== 'string' ||
      typeof rec.entry_hash !== 'string'
    ) {
      return null;
    }
    rows.push({
      seq: rec.seq,
      timestamp: rec.timestamp,
      actor: rec.actor,
      action: rec.action,
      target: rec.target,
      outcome: rec.outcome,
      details: rec.details,
      prevHash: rec.prev_hash,
      entryHash: rec.entry_hash,
    });
  }
  return rows;
}

async function verifyIndividualAuditHashes(entries: AuditEntry[]): Promise<{
  valid: boolean;
  message: string;
}> {
  if (entries.length === 0) {
    return { valid: true, message: 'No assessment-scoped audit entries embedded.' };
  }
  const ordered = [...entries].sort((a, b) => a.seq - b.seq);
  for (let i = 0; i < ordered.length; i++) {
    const entry = ordered[i];
    const payload = [
      String(entry.seq),
      entry.timestamp,
      entry.actor,
      entry.action,
      entry.target,
      entry.outcome,
      entry.details,
      entry.prevHash,
    ].join('|');
    const recomputed = (await digestHex(payload)).hex;
    if (recomputed !== entry.entryHash) {
      return {
        valid: false,
        message: `Audit entry #${entry.seq} hash does not match its fields.`,
      };
    }
    if (i > 0 && ordered[i - 1].seq + 1 === entry.seq && entry.prevHash !== ordered[i - 1].entryHash) {
      return {
        valid: false,
        message: `Broken previous-hash link between entry #${ordered[i - 1].seq} and #${entry.seq}.`,
      };
    }
  }
  return {
    valid: true,
    message: `Verified ${ordered.length} embedded audit entry hash(es).`,
  };
}

export async function verifyExportedJsonDocument(
  rawJson: string
): Promise<VerificationResult> {
  const emptyFail = (msg: string, status: 'failed' | 'unsupported' = 'failed'): VerificationResult => ({
    status,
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
    issues: [msg],
  });

  if (!rawJson.trim()) {
    return emptyFail('Paste JSON text or upload a .json export file to verify.');
  }
  if (new TextEncoder().encode(rawJson).byteLength > MAX_VERIFY_BYTES) {
    return emptyFail('File exceeds the 5 MB verification safety limit.');
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJson);
  } catch {
    return emptyFail('Invalid JSON syntax. Make sure the full exported file was loaded.');
  }

  const root = asRecord(parsedRaw);
  if (!root) {
    return emptyFail('Expected a top-level JSON object.', 'unsupported');
  }

  const schemaVersion = typeof root.schema_version === 'string' ? root.schema_version : '';
  const exportType = typeof root.export_type === 'string' ? root.export_type : 'unknown';
  const exportedAt = typeof root.exported_at === 'string' ? root.exported_at : '—';
  const integrity = asRecord(root.integrity);

  if (!integrity || typeof integrity.payload_digest !== 'string') {
    return emptyFail(
      'Missing integrity.payload_digest metadata. Only DRACO10101 evidence and triage session exports can be verified here.',
      'unsupported'
    );
  }

  const declaredDigest = integrity.payload_digest.trim().toLowerCase();
  const declaredAlg = typeof integrity.algorithm === 'string' ? integrity.algorithm : 'SHA-256';
  const issues: string[] = [];
  const summaryLines: string[] = [];
  let payloadToHash: unknown = null;
  let auditStatus: VerificationResult['auditStatus'] = 'not_applicable';
  let auditMessage = 'Not applicable for this export type.';

  if (schemaVersion === EVIDENCE_SCHEMA_VERSION) {
    const evidence = asRecord(root.evidence);
    if (!evidence) {
      return emptyFail('Missing evidence object in evidence export.');
    }
    payloadToHash = evidence;

    const auditRows = normalizeAuditRows(evidence.audit_logs);
    if (auditRows === null) {
      auditStatus = 'failed';
      auditMessage = 'Embedded audit_logs array is missing or malformed.';
      issues.push(auditMessage);
    } else if (exportType === 'workspace_evidence_bundle') {
      const chainRes = await verifyAuditChain(auditRows);
      auditStatus = chainRes.valid ? 'verified' : 'failed';
      auditMessage = chainRes.message;
      if (!chainRes.valid) issues.push(chainRes.message);
    } else {
      const hashRes = await verifyIndividualAuditHashes(auditRows);
      auditStatus = hashRes.valid ? 'verified' : 'failed';
      auditMessage = hashRes.message;
      if (!hashRes.valid) issues.push(hashRes.message);
    }

    const findingsCount = Array.isArray(evidence.findings) ? evidence.findings.length : 0;
    const recsCount = Array.isArray(evidence.recommendations)
      ? evidence.recommendations.length
      : 0;
    const assessment = asRecord(evidence.assessment);
    if (assessment && typeof assessment.target === 'string') {
      summaryLines.push(`Target: ${assessment.target} (${String(assessment.mode ?? '—')})`);
    }
    if (typeof evidence.assessment_count === 'number') {
      summaryLines.push(`Assessments in bundle: ${evidence.assessment_count}`);
    }
    summaryLines.push(
      `Findings: ${findingsCount} · Recommendations: ${recsCount} · Audit entries: ${auditRows?.length ?? 0}`
    );
  } else if (schemaVersion === TRIAGE_EXPORT_SCHEMA_VERSION) {
    const sessionRoot = asRecord(root.triage_session);
    if (!sessionRoot) {
      return emptyFail('Missing triage_session object in triage export.');
    }
    payloadToHash = sessionRoot;

    const sessionMeta = asRecord(sessionRoot.session);
    const riskSummary = asRecord(sessionRoot.risk_summary);
    const messages = Array.isArray(sessionRoot.messages) ? sessionRoot.messages : [];
    summaryLines.push(
      `Messages: ${messages.length} · Redacted values: ${String(sessionMeta?.redacted_values_count ?? integrity.redacted_values_count ?? 0)}`
    );
    if (sessionMeta) {
      summaryLines.push(
        `Route: ${String(sessionMeta.route ?? '—')} · Model: ${String(sessionMeta.model_label ?? '—')}`
      );
    }
    if (riskSummary && typeof riskSummary.risk_score === 'number') {
      summaryLines.push(
        `Triage risk summary: ${riskSummary.risk_score}/100 (${String(riskSummary.risk_tier ?? '—')}) · Findings: ${String(riskSummary.total_findings ?? 0)}`
      );
    }
  } else {
    return {
      ...emptyFail(
        `Unsupported schema version "${schemaVersion || 'none'}". Supported: ${EVIDENCE_SCHEMA_VERSION}, ${TRIAGE_EXPORT_SCHEMA_VERSION}.`,
        'unsupported'
      ),
      schemaVersion: schemaVersion || 'none',
      exportType,
      exportedAt,
    };
  }

  const digest = await digestHex(canonicalJson(payloadToHash));
  const computedDigest = digest.hex.toLowerCase();
  const digestMatch = computedDigest === declaredDigest;
  if (!digestMatch) {
    issues.unshift('Payload digest mismatch — this file may have been edited after export.');
  }
  if (declaredAlg !== digest.algorithm) {
    issues.push(
      `Export declared ${declaredAlg}, while this browser computed ${digest.algorithm}.`
    );
  }

  const verified = digestMatch && auditStatus !== 'failed';
  return {
    status: verified ? 'verified' : 'failed',
    schemaVersion,
    exportType,
    exportedAt,
    algorithm: digest.algorithm,
    declaredDigest,
    computedDigest,
    digestMatch,
    auditStatus,
    auditMessage,
    summaryLines,
    issues,
  };
}
