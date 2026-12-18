import {
  AdvisoryEntry,
  AssessmentRun,
  AuditEntry,
  DefenceMode,
  DefensiveRecommendation,
  FindingSeverity,
  GuardCheckResult,
  ScopeEvaluation,
  ScopeRule,
  SecurityFinding,
  SoftwarePackage,
} from '../types/defence';

export const MAX_INPUT_BYTES = 524_288;
const MAX_LOG_LINES = 10_000;
const MAX_LINE_LENGTH = 2_000;

const VALID_MODES = new Set<DefenceMode>(['OFFLINE', 'RESEARCH', 'DEFENCE', 'LAB']);

const SEVERITY_WEIGHTS: Record<FindingSeverity, number> = {
  Critical: 30,
  High: 18,
  Medium: 10,
  Low: 4,
  Info: 1,
};

const SEVERITY_RANK: Record<FindingSeverity, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
  Info: 4,
};

function shortId(prefix: string): string {
  const rand = Math.random().toString(16).slice(2, 8);
  const stamp = Date.now().toString(16).slice(-4);
  return `${prefix}-${stamp}${rand}`;
}

export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function evaluateScope(
  target: string,
  mode: DefenceMode,
  rules: ScopeRule[],
  todayIso = new Date().toISOString().slice(0, 10)
): ScopeEvaluation {
  const cleanTarget = target.trim();
  if (!cleanTarget) {
    return {
      allowed: false,
      target: '',
      mode,
      reason: 'Select or enter a target hostname before running an assessment.',
      authorizationRef: '',
      scopeId: '',
    };
  }
  if (!VALID_MODES.has(mode)) {
    return {
      allowed: false,
      target: cleanTarget,
      mode,
      reason: `Operating mode "${mode}" is not allowed by security policy.`,
      authorizationRef: '',
      scopeId: '',
    };
  }
  const match = rules.find(
    (r) => r.target.trim().toLowerCase() === cleanTarget.toLowerCase()
  );
  if (!match) {
    return {
      allowed: false,
      target: cleanTarget,
      mode,
      reason: `Target "${cleanTarget}" is not listed in approved scope rules. External or undocumented targets are blocked.`,
      authorizationRef: '',
      scopeId: '',
    };
  }
  if (!match.active) {
    return {
      allowed: false,
      target: match.target,
      mode,
      reason: `Scope rule for "${match.target}" is currently inactive.`,
      authorizationRef: match.authorizationRef,
      scopeId: match.id,
    };
  }
  if (!match.authorizationRef.trim()) {
    return {
      allowed: false,
      target: match.target,
      mode,
      reason: `Missing documented authorisation reference for "${match.target}".`,
      authorizationRef: '',
      scopeId: match.id,
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(match.expiresAt) || todayIso > match.expiresAt) {
    return {
      allowed: false,
      target: match.target,
      mode,
      reason: `Authorisation ${match.authorizationRef} expired on ${match.expiresAt || 'unknown date'}.`,
      authorizationRef: match.authorizationRef,
      scopeId: match.id,
    };
  }
  if (!match.allowedModes.includes(mode)) {
    return {
      allowed: false,
      target: match.target,
      mode,
      reason: `Mode ${mode} is not authorised for "${match.target}" (allowed: ${match.allowedModes.join(', ') || 'none'}).`,
      authorizationRef: match.authorizationRef,
      scopeId: match.id,
    };
  }
  return {
    allowed: true,
    target: match.target,
    mode,
    reason: `Authorised under ${match.authorizationRef} through ${match.expiresAt}.`,
    authorizationRef: match.authorizationRef,
    scopeId: match.id,
  };
}

interface LogRule {
  id: string;
  pattern: RegExp;
  severity: FindingSeverity;
  burstThreshold: number;
  title: string;
  category: string;
  remediation: string;
}

const LOG_RULES: LogRule[] = [
  {
    id: 'ssh-failed-auth',
    pattern: /Failed password for|authentication failure/i,
    severity: 'High',
    burstThreshold: 3,
    title: 'Repeated failed authentication attempts',
    category: 'Authentication',
    remediation:
      'Enable key-based SSH authentication, disable password logins, and enforce rate limiting or Fail2ban.',
  },
  {
    id: 'root-login',
    pattern: /Accepted (password|keyboard-interactive) for root/i,
    severity: 'Critical',
    burstThreshold: 1,
    title: 'Direct root password login observed',
    category: 'Authentication',
    remediation:
      'Set PermitRootLogin no in sshd_config and switch to a dedicated non-root operator account with audited sudo.',
  },
  {
    id: 'encoded-powershell',
    pattern: /powershell[^\n]{0,80}-(?:enc|encodedcommand)\b/i,
    severity: 'High',
    burstThreshold: 1,
    title: 'Encoded PowerShell invocation in log',
    category: 'Endpoint Activity',
    remediation:
      'Verify the script origin against your approved change log and enable PowerShell Script Block Logging.',
  },
  {
    id: 'http-probe',
    pattern: /"(?:GET|POST|HEAD) \/(?:wp-login\.php|xmlrpc\.php|\.env|phpmyadmin|\.git\/)/i,
    severity: 'Medium',
    burstThreshold: 1,
    title: 'Web reconnaissance path probing detected',
    category: 'Web & HTTP',
    remediation:
      'Deny dotfiles and admin paths at the reverse proxy and restrict exposure to authorised networks.',
  },
  {
    id: 'http-5xx',
    pattern: /" 50[0-4] \d+/,
    severity: 'Medium',
    burstThreshold: 3,
    title: 'Elevated HTTP 5xx server error rate',
    category: 'Availability',
    remediation:
      'Inspect worker logs, upstream timeouts, and available memory headroom.',
  },
  {
    id: 'sudo-denied',
    pattern: /user NOT in sudoers|3 incorrect password attempts/i,
    severity: 'Medium',
    burstThreshold: 1,
    title: 'Unauthorised or failed privilege escalation attempt',
    category: 'Privilege Management',
    remediation:
      'Review sudoers membership and confirm whether the account belongs to an authorised operator.',
  },
  {
    id: 'service-stop',
    pattern: /Out of memory: Killed process|entered failed state|unexpectedly terminated/i,
    severity: 'Low',
    burstThreshold: 1,
    title: 'Service crash or low-memory termination event',
    category: 'Availability',
    remediation:
      'Review memory budgets on constrained devices and verify whether a service baseline restore is needed.',
  },
  {
    id: 'draco-guard-indicator',
    pattern: /"rule"\s*:\s*"indicator_hit"/i,
    severity: 'High',
    burstThreshold: 1,
    title: 'Draco Guard blocked trap path or automated scanner user-agent',
    category: 'Edge Defence',
    remediation:
      'Confirm the source IP is not an authorised test host, keep trap paths non-routable, and retain the JSON event as evidence.',
  },
  {
    id: 'draco-guard-burst',
    pattern: /"rule"\s*:\s*"agentic_burst"/i,
    severity: 'High',
    burstThreshold: 1,
    title: 'Draco Guard rate-limited high-velocity or path-sweep burst',
    category: 'Edge Defence',
    remediation:
      'Inspect the offending source address, review gateway rate thresholds, and keep API routes bounded behind authentication.',
  },
];

export function analyzeLogs(
  rawLog: string,
  assessmentId: string
): SecurityFinding[] {
  if (!rawLog.trim()) return [];
  const lines = rawLog.split(/\r?\n/).slice(0, MAX_LOG_LINES);
  const hits = new Map<string, Array<{ line: number; text: string }>>();

  for (let i = 0; i < lines.length; i += 1) {
    const line = (lines[i] ?? '').slice(0, MAX_LINE_LENGTH);
    for (const rule of LOG_RULES) {
      if (rule.pattern.test(line)) {
        const list = hits.get(rule.id) ?? [];
        list.push({ line: i + 1, text: line.trim() });
        hits.set(rule.id, list);
      }
    }
  }

  const now = new Date().toISOString();
  const findings: SecurityFinding[] = [];
  for (const rule of LOG_RULES) {
    const matched = hits.get(rule.id);
    if (!matched || matched.length === 0) continue;
    const count = matched.length;
    const severity: FindingSeverity =
      rule.burstThreshold > 1 && count < rule.burstThreshold
        ? 'Low'
        : rule.severity;
    const samples = matched
      .slice(0, 3)
      .map((m) => `L${m.line}: ${m.text.slice(0, 140)}`)
      .join('; ');
    findings.push({
      id: shortId('fnd'),
      assessmentId,
      agent: 'Log Analysis',
      category: rule.category,
      severity,
      title: `${rule.title} (${count} ${count === 1 ? 'event' : 'events'})`,
      detail: `Matched ${count} log line(s) across ${lines.length} inspected line(s).`,
      evidence: samples,
      remediation: rule.remediation,
      createdAt: now,
    });
  }
  return findings;
}

function parseVersion(raw: string): number[] {
  const parts = (String(raw).match(/\d+/g) ?? []).map((n) => Number(n));
  while (parts.length < 3) parts.push(0);
  return parts.slice(0, 4);
}

export function compareVersions(a: string, b: string): number {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  const len = Math.max(va.length, vb.length);
  for (let i = 0; i < len; i += 1) {
    const da = va[i] ?? 0;
    const db = vb[i] ?? 0;
    if (da !== db) return da < db ? -1 : 1;
  }
  return 0;
}

export function matchVulnerabilities(
  packages: SoftwarePackage[],
  advisories: AdvisoryEntry[],
  assessmentId: string
): SecurityFinding[] {
  const now = new Date().toISOString();
  const findings: SecurityFinding[] = [];
  for (const pkg of packages) {
    const name = pkg.name.trim();
    const version = pkg.version.trim();
    if (!name || !version) continue;
    const key = name.toLowerCase();
    for (const adv of advisories) {
      const prod = adv.product.toLowerCase();
      if (!(key.includes(prod) || prod.includes(key))) continue;
      if (compareVersions(version, adv.affectedLt) >= 0) continue;
      if (adv.affectedGte && compareVersions(version, adv.affectedGte) < 0) continue;
      findings.push({
        id: shortId('fnd'),
        assessmentId,
        agent: 'Vulnerability Intelligence',
        category: 'Known Vulnerability',
        severity: adv.severity,
        title: `${adv.cve}: ${name} ${version} — ${adv.title}`,
        detail: `Installed version ${version} matches offline advisory rule (< ${adv.affectedLt}, CVSS ${adv.cvss.toFixed(1)}).`,
        evidence: `Package: ${name}==${version} · Advisory: ${adv.cve}`,
        remediation: adv.remediation,
        createdAt: now,
      });
    }
  }
  return findings;
}

interface ConfigRule {
  pattern: RegExp;
  severity: Exclude<FindingSeverity, 'Info'>;
  title: string;
  remediation: string;
  redact?: boolean;
}

const CONFIG_RULES: ConfigRule[] = [
  {
    pattern: /^\s*PermitRootLogin\s+(yes|without-password)\b/i,
    severity: 'Critical',
    title: 'SSH permits direct root login',
    remediation:
      'Set "PermitRootLogin no" after verifying a non-root operator account can log in.',
  },
  {
    pattern: /^\s*PasswordAuthentication\s+yes\b/i,
    severity: 'High',
    title: 'SSH password authentication is enabled',
    remediation:
      'Deploy Ed25519 SSH keys first, set "PasswordAuthentication no", and keep an active console session while testing.',
  },
  {
    pattern: /^\s*ssl_protocols\s+[^\n]*(SSLv2|SSLv3|TLSv1(?:\.0)?(?:\s|$)|TLSv1\.1)/i,
    severity: 'High',
    title: 'Deprecated SSL/TLS protocol enabled',
    remediation: 'Restrict ssl_protocols to "TLSv1.2 TLSv1.3" and reload the web server.',
  },
  {
    pattern: /^\s*server_tokens\s+on\b/i,
    severity: 'Low',
    title: 'Web server advertises exact version banner',
    remediation: 'Set "server_tokens off;" in nginx.conf to reduce passive fingerprinting.',
  },
  {
    pattern: /Access-Control-Allow-Origin\s*[:=]?\s*['"]?\*['"]?/i,
    severity: 'Medium',
    title: 'Wildcard CORS origin configured',
    remediation: 'Replace "*" with an explicit allowlist of trusted origins.',
  },
  {
    pattern: /^\s*DEBUG\s*[:=]\s*(true|1|yes)\b/i,
    severity: 'Medium',
    title: 'Debug mode enabled in configuration',
    remediation: 'Set DEBUG=false for deployed or shared services to avoid exposing stack traces.',
  },
  {
    pattern: /^\s*([A-Z0-9_]*(?:API_KEY|SECRET|PASSWORD|TOKEN)[A-Z0-9_]*)\s*[:=]\s*\S{8,}/i,
    severity: 'Critical',
    title: 'Potential hardcoded secret or credential in configuration',
    remediation:
      'Move secrets into environment variables outside version control and rotate any exposed value immediately.',
    redact: true,
  },
  {
    pattern: /\bSMB1\b|EnableSMB1Protocol\s+(True|1)/i,
    severity: 'High',
    title: 'Legacy SMBv1 protocol reference enabled',
    remediation: 'Disable SMBv1 unless strictly required by isolated legacy hardware.',
  },
  {
    pattern: /setAllowUniversalAccessFromFileURLs\s*\(\s*true\s*\)|allowUniversalAccessFromFileURLs\s*=\s*true/i,
    severity: 'Critical',
    title: 'Android WebView permits universal access from file URLs',
    remediation:
      'Set settings.setAllowUniversalAccessFromFileURLs(false) and serve local assets via WebViewAssetLoader.',
  },
  {
    pattern: /setAllowFileAccessFromFileURLs\s*\(\s*true\s*\)|allowFileAccessFromFileURLs\s*=\s*true/i,
    severity: 'High',
    title: 'Android WebView permits cross-file access from file URLs',
    remediation: 'Set settings.setAllowFileAccessFromFileURLs(false).',
  },
  {
    pattern: /setAllow(?:File|Content)Access\s*\(\s*true\s*\)|allow(?:File|Content)Access\s*=\s*true/i,
    severity: 'Medium',
    title: 'Android WebView enables file or content URI access',
    remediation:
      'Set settings.setAllowFileAccess(false) and settings.setAllowContentAccess(false) unless explicitly required.',
  },
  {
    pattern: /MIXED_CONTENT_ALWAYS_ALLOW|MIXED_CONTENT_COMPATIBILITY_MODE/i,
    severity: 'High',
    title: 'Android WebView permits mixed HTTP/HTTPS content',
    remediation:
      'Set settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW).',
  },
  {
    pattern: /Content-Security-Policy[^\n]*(?:'unsafe-eval'|script-src[^;\n]*'unsafe-inline')/i,
    severity: 'High',
    title: 'Permissive Content-Security-Policy script directive',
    remediation:
      'Move scripts into external files and tighten CSP to "script-src \'self\'; base-uri \'self\'; form-action \'self\'".',
  },
];

export function auditConfiguration(
  rawConfig: string,
  assessmentId: string
): SecurityFinding[] {
  if (!rawConfig.trim()) return [];
  const lines = rawConfig.split(/\r?\n/).slice(0, 5_000);
  const now = new Date().toISOString();
  const findings: SecurityFinding[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? '';
    const stripped = rawLine.trim();
    if (!stripped || stripped.startsWith('#') || stripped.startsWith('//')) continue;
    for (const rule of CONFIG_RULES) {
      const match = rawLine.slice(0, 1_000).match(rule.pattern);
      if (!match) continue;
      const evidence = rule.redact
        ? `Line ${i + 1}: ${match[1] || 'CREDENTIAL'}=[REDACTED]`
        : `Line ${i + 1}: ${stripped.slice(0, 160)}`;
      findings.push({
        id: shortId('fnd'),
        assessmentId,
        agent: 'Configuration Audit',
        category: 'Hardening',
        severity: rule.severity,
        title: rule.title,
        detail: 'Detected defensive hardening gap in supplied configuration text.',
        evidence,
        remediation: rule.remediation,
        createdAt: now,
      });
    }
  }
  return findings;
}

export function computeRiskSummary(findings: SecurityFinding[]): {
  riskScore: number;
  riskTier: Exclude<FindingSeverity, 'Info'>;
  counts: Record<FindingSeverity, number>;
  prioritised: SecurityFinding[];
} {
  const counts: Record<FindingSeverity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
    Info: 0,
  };
  let raw = 0;
  for (const f of findings) {
    counts[f.severity] += 1;
    raw += SEVERITY_WEIGHTS[f.severity];
  }
  const riskScore = Math.min(100, raw);
  let riskTier: Exclude<FindingSeverity, 'Info'> = 'Low';
  if (riskScore >= 65 || counts.Critical >= 2) riskTier = 'Critical';
  else if (riskScore >= 40 || counts.Critical === 1) riskTier = 'High';
  else if (riskScore >= 18) riskTier = 'Medium';

  const prioritised = [...findings].sort((a, b) => {
    const diff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    return diff !== 0 ? diff : a.title.localeCompare(b.title);
  });

  return { riskScore, riskTier, counts, prioritised };
}

export function buildRecommendations(
  findings: SecurityFinding[],
  assessmentId: string
): DefensiveRecommendation[] {
  const now = new Date().toISOString();
  const seen = new Set<string>();
  const out: DefensiveRecommendation[] = [];

  for (const f of findings) {
    if (!f.remediation.trim()) continue;
    const title = `Remediate: ${f.title}`.slice(0, 160);
    if (seen.has(title)) continue;
    seen.add(title);
    const highImpact = f.severity === 'Critical' || f.severity === 'High';
    out.push({
      id: shortId('rec'),
      assessmentId,
      findingId: f.id,
      title,
      actionSteps: f.remediation,
      rollbackSteps:
        'Back up the target configuration file or service baseline before editing so the prior state can be restored immediately.',
      impact: highImpact
        ? 'High — verify backup & maintenance window first'
        : 'Low to Moderate',
      status: 'pending_approval',
      reviewer: '',
      reviewNote: '',
      reviewedAt: '',
      createdAt: now,
    });
  }
  return out;
}

export async function digestHex(input: string): Promise<{ algorithm: 'SHA-256' | 'FNV-1a-fallback'; hex: string }> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return { algorithm: 'SHA-256', hex };
  }
  // Deterministic fallback when SubtleCrypto is unavailable in non-HTTPS contexts
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return {
    algorithm: 'FNV-1a-fallback',
    hex: `fallback-${(hash >>> 0).toString(16).padStart(8, '0')}`,
  };
}

async function sha256Hex(input: string): Promise<string> {
  return (await digestHex(input)).hex;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalJson(item))).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const pairs: string[] = [];
  for (const key of keys) {
    if (record[key] === undefined) continue;
    pairs.push(`${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  }
  return `{${pairs.join(',')}}`;
}

export function sanitizeEvidenceId(raw: string): string {
  return String(raw || 'export').replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^[._]+|[._]+$/g, '') || 'export';
}

export async function createAuditEntry(
  prevEntries: AuditEntry[],
  params: {
    actor: string;
    action: string;
    target: string;
    outcome: string;
    details: string;
  }
): Promise<AuditEntry> {
  const last = prevEntries[prevEntries.length - 1];
  const seq = last ? last.seq + 1 : 1;
  const prevHash = last ? last.entryHash : 'GENESIS';
  const timestamp = new Date().toISOString();
  const payload = [
    String(seq),
    timestamp,
    params.actor,
    params.action,
    params.target,
    params.outcome,
    params.details,
    prevHash,
  ].join('|');
  const entryHash = await sha256Hex(payload);
  return {
    seq,
    timestamp,
    actor: params.actor,
    action: params.action,
    target: params.target,
    outcome: params.outcome,
    details: params.details,
    prevHash,
    entryHash,
  };
}

export async function verifyAuditChain(
  entries: AuditEntry[]
): Promise<{ valid: boolean; count: number; message: string }> {
  let expectedPrev = 'GENESIS';
  for (const entry of entries) {
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        count: entries.length,
        message: `Broken previous-hash link at entry #${entry.seq}.`,
      };
    }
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
    const recomputed = await sha256Hex(payload);
    if (recomputed !== entry.entryHash) {
      return {
        valid: false,
        count: entries.length,
        message: `Hash mismatch detected at entry #${entry.seq}.`,
      };
    }
    expectedPrev = entry.entryHash;
  }
  return {
    valid: true,
    count: entries.length,
    message:
      entries.length === 0
        ? 'Audit log is empty (genesis state).'
        : `All ${entries.length} audit entries verified with SHA-256 chaining.`,
  };
}

const GUARD_SUSPICIOUS_UA = /(artex-enrich|norma\/|sqlmap|nuclei|ffuf)/i;
const GUARD_TRAP_PATHS =
  /^\/(\.env|\.git|wp-login\.php|wp-admin|actuator|api\/debug)(\/|$)/i;

export function simulateDracoGuardCheck(params: {
  path: string;
  userAgent: string;
  remoteIp: string;
  forwardedIp: string;
  trustProxy: boolean;
  recentRequests: number;
  recentUniquePaths: number;
}): GuardCheckResult {
  const effectiveIp = (
    params.trustProxy && params.forwardedIp.trim()
      ? params.forwardedIp.trim()
      : params.remoteIp.trim() || 'unknown'
  ).slice(0, 64);

  const pathOnly = (params.path || '/').split('?')[0];
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathOnly).replace(/\/{2,}/g, '/');
  } catch {
    return {
      statusCode: 400,
      rule: 'malformed_path',
      normalizedPath: pathOnly,
      effectiveIp,
      detail: 'Rejected malformed percent-encoded request path.',
    };
  }

  if (GUARD_TRAP_PATHS.test(decoded) || GUARD_SUSPICIOUS_UA.test(params.userAgent)) {
    return {
      statusCode: 403,
      rule: 'indicator_hit',
      normalizedPath: decoded,
      effectiveIp,
      detail: `Blocked by trap-path or scanner user-agent rule for ${effectiveIp}.`,
    };
  }

  if (params.recentRequests + 1 > 45 || params.recentUniquePaths + 1 > 15) {
    return {
      statusCode: 429,
      rule: 'agentic_burst',
      normalizedPath: decoded,
      effectiveIp,
      detail: `Rate limit triggered (${params.recentRequests + 1} req/min, ${params.recentUniquePaths + 1} unique paths) with Retry-After: 60.`,
    };
  }

  return {
    statusCode: 200,
    rule: 'ok',
    normalizedPath: decoded,
    effectiveIp,
    detail: `Allowed request from ${effectiveIp} to ${decoded}.`,
  };
}

export function generateDefenceMarkdownReport(params: {
  run: AssessmentRun;
  findings: SecurityFinding[];
  recommendations: DefensiveRecommendation[];
  chainStatus: string;
}): string {
  const { run, findings, recommendations, chainStatus } = params;
  const lines = [
    `# DRACO10101 Security Assessment Report — ${run.target}`,
    '',
    `- **Assessment ID:** \`${run.id}\``,
    `- **Operating Mode:** \`${run.mode}\``,
    `- **Authorisation Reference:** \`${run.authorizationRef || 'N/A'}\``,
    `- **Status:** ${run.status}`,
    `- **Risk Score / Tier:** ${run.riskScore} / 100 (${run.riskTier})`,
    `- **Generated (UTC):** ${run.createdAt}`,
    `- **Audit Trail Integrity:** ${chainStatus}`,
    '',
    '## Executive Summary',
    run.summary,
    '',
    '## Severity Breakdown',
    `- Critical: ${run.severityCounts.Critical}`,
    `- High: ${run.severityCounts.High}`,
    `- Medium: ${run.severityCounts.Medium}`,
    `- Low: ${run.severityCounts.Low}`,
    `- Info: ${run.severityCounts.Info}`,
    '',
    '## Prioritised Findings',
  ];

  if (findings.length === 0) {
    lines.push('No findings recorded for the supplied inputs.');
  } else {
    findings.forEach((f, idx) => {
      lines.push(
        `### ${idx + 1}. [${f.severity}] ${f.title}`,
        `- **Agent:** ${f.agent} | **Category:** ${f.category}`,
        `- **Detail:** ${f.detail}`,
        `- **Evidence:** \`${f.evidence}\``,
        `- **Recommended Action:** ${f.remediation}`,
        ''
      );
    });
  }

  lines.push('## Human Approval Gate & Defensive Recommendations');
  if (recommendations.length === 0) {
    lines.push('No state-changing recommendations queued.');
  } else {
    for (const rec of recommendations) {
      const reviewLine = rec.reviewer
        ? ` — ${rec.status.toUpperCase()} by ${rec.reviewer} (${rec.reviewedAt})${rec.reviewNote ? ` · Note: ${rec.reviewNote}` : ''}`
        : ' — Awaiting explicit human approval';
      lines.push(
        `- **[${rec.status}] ${rec.title}**${reviewLine}`,
        `  - Action: ${rec.actionSteps}`,
        `  - Rollback: ${rec.rollbackSteps}`
      );
    }
  }
  lines.push('');
  return lines.join('\n');
}

export function generateDefenceHtmlReport(params: {
  run: AssessmentRun;
  findings: SecurityFinding[];
  recommendations: DefensiveRecommendation[];
  chainStatus: string;
}): string {
  const { run, findings, recommendations, chainStatus } = params;
  const e = escapeHtml;

  const findingsRows =
    findings
      .map(
        (f) =>
          `<tr><td>${e(f.severity)}</td><td>${e(f.agent)}</td><td><strong>${e(
            f.title
          )}</strong><br/><small>${e(f.evidence)}</small></td><td>${e(
            f.remediation
          )}</td></tr>`
      )
      .join('') || '<tr><td colspan="4">No findings recorded.</td></tr>';

  const recRows =
    recommendations
      .map(
        (rec) =>
          `<li><strong>[${e(rec.status)}]</strong> ${e(rec.title)} — ${e(
            rec.actionSteps
          )} <em>(Rollback: ${e(rec.rollbackSteps)})</em>${
            rec.reviewer
              ? ` · Reviewed by ${e(rec.reviewer)} (${e(rec.reviewedAt)})`
              : ''
          }</li>`
      )
      .join('') || '<li>No recommendations queued.</li>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <title>DRACO10101 Report — ${e(run.target)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b0f0d; color: #eef4f0; margin: 0; padding: 24px; line-height: 1.5; }
    h1, h2 { margin: 0 0 10px; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #233029; padding: 10px; text-align: left; vertical-align: top; font-size: 13px; }
    th { background: #121815; color: #34d399; }
    small, .muted { color: #9fb0a6; }
    code { font-family: ui-monospace, Consolas, monospace; font-size: 12px; }
    @media print { body { background: #ffffff; color: #111827; } th { background: #f3f4f6; color: #111827; } th, td { border-color: #d1d5db; } small, .muted { color: #4b5563; } }
  </style>
</head>
<body>
  <h1>DRACO10101 Security Report — ${e(run.target)}</h1>
  <p class="muted">ID: <code>${e(run.id)}</code> · Mode: <code>${e(run.mode)}</code> · Auth: <code>${e(run.authorizationRef || 'N/A')}</code> · Risk: ${run.riskScore}/100 (${e(run.riskTier)}) · Audit: ${e(chainStatus)}</p>
  <p>${e(run.summary)}</p>
  <h2>Prioritised Findings</h2>
  <table>
    <thead><tr><th>Severity</th><th>Agent</th><th>Finding &amp; Evidence</th><th>Remediation</th></tr></thead>
    <tbody>${findingsRows}</tbody>
  </table>
  <h2>Human Approval Gate</h2>
  <ul>${recRows}</ul>
</body>
</html>`;
}

export const EVIDENCE_SCHEMA_VERSION = 'draco10101.evidence.v1';

const RISK_FORMULA_LABEL =
  'Critical*30 + High*18 + Medium*10 + Low*4 + Info*1 (capped at 100)';

function buildRiskSummaryBlock(
  run: AssessmentRun,
  findings: SecurityFinding[],
  recommendations: DefensiveRecommendation[]
) {
  const findingsByAgent: Record<string, number> = {
    'Log Analysis': 0,
    'Vulnerability Intelligence': 0,
    'Configuration Audit': 0,
  };
  for (const f of findings) {
    findingsByAgent[f.agent] = (findingsByAgent[f.agent] ?? 0) + 1;
  }

  const recommendationsByStatus: Record<string, number> = {
    pending_approval: 0,
    approved: 0,
    rejected: 0,
    deferred: 0,
  };
  for (const rec of recommendations) {
    recommendationsByStatus[rec.status] =
      (recommendationsByStatus[rec.status] ?? 0) + 1;
  }

  return {
    risk_score: run.riskScore,
    risk_tier: run.riskTier,
    max_score: 100,
    formula: RISK_FORMULA_LABEL,
    total_findings: findings.length,
    severity_counts: {
      Critical: run.severityCounts.Critical,
      High: run.severityCounts.High,
      Medium: run.severityCounts.Medium,
      Low: run.severityCounts.Low,
      Info: run.severityCounts.Info,
    },
    findings_by_agent: findingsByAgent,
    recommendations_by_status: recommendationsByStatus,
  };
}

function formatAuditEntryForEvidence(entry: AuditEntry) {
  return {
    seq: entry.seq,
    timestamp: entry.timestamp,
    actor: entry.actor,
    action: entry.action,
    target: entry.target,
    outcome: entry.outcome,
    details: entry.details,
    prev_hash: entry.prevHash,
    entry_hash: entry.entryHash,
  };
}

function formatFindingForEvidence(f: SecurityFinding) {
  return {
    id: f.id,
    assessment_id: f.assessmentId,
    agent: f.agent,
    category: f.category,
    severity: f.severity,
    title: f.title,
    detail: f.detail,
    evidence: f.evidence,
    remediation: f.remediation,
    created_at: f.createdAt,
  };
}

function formatRecommendationForEvidence(rec: DefensiveRecommendation) {
  return {
    id: rec.id,
    assessment_id: rec.assessmentId,
    finding_id: rec.findingId,
    title: rec.title,
    action_steps: rec.actionSteps,
    rollback_steps: rec.rollbackSteps,
    impact: rec.impact,
    status: rec.status,
    reviewer: rec.reviewer,
    review_note: rec.reviewNote,
    reviewed_at: rec.reviewedAt,
    created_at: rec.createdAt,
  };
}

function filterAssessmentAuditEntries(
  auditEntries: AuditEntry[],
  assessmentId: string,
  recommendations: DefensiveRecommendation[]
): AuditEntry[] {
  const recIds = new Set(recommendations.map((r) => r.id));
  return auditEntries
    .filter((entry) => entry.details.includes(assessmentId) || recIds.has(entry.target))
    .sort((a, b) => a.seq - b.seq);
}

export async function generateAssessmentEvidenceJson(params: {
  run: AssessmentRun;
  findings: SecurityFinding[];
  recommendations: DefensiveRecommendation[];
  auditEntries: AuditEntry[];
  exportedAt?: string;
}): Promise<string> {
  const { run, findings, recommendations, auditEntries } = params;
  const exportedAt = params.exportedAt ?? new Date().toISOString();
  const chainResult = await verifyAuditChain(auditEntries);
  const matchedAudit = filterAssessmentAuditEntries(
    auditEntries,
    run.id,
    recommendations
  );
  const headHash =
    auditEntries.length > 0
      ? auditEntries[auditEntries.length - 1].entryHash
      : 'GENESIS';

  const evidence = {
    assessment: {
      id: run.id,
      target: run.target,
      mode: run.mode,
      authorization_ref: run.authorizationRef || 'N/A',
      status: run.status,
      created_at: run.createdAt,
      summary: run.summary,
    },
    risk_summary: buildRiskSummaryBlock(run, findings, recommendations),
    findings: findings.map(formatFindingForEvidence),
    recommendations: recommendations.map(formatRecommendationForEvidence),
    audit_logs: matchedAudit.map(formatAuditEntryForEvidence),
  };

  const payloadDigest = await digestHex(canonicalJson(evidence));

  const envelope = {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    framework: 'DRACO10101 Multi-Agent Cyber Defence Framework',
    export_type: 'assessment_evidence',
    exported_at: exportedAt,
    integrity: {
      algorithm: payloadDigest.algorithm,
      canonicalization: 'json-sort-keys-compact-utf8',
      payload_digest: payloadDigest.hex,
      audit_chain: {
        verified: chainResult.valid,
        total_entries: chainResult.count,
        matched_entries: matchedAudit.length,
        head_hash: headHash,
        message: chainResult.message,
      },
    },
    evidence,
  };

  return `${JSON.stringify(envelope, null, 2)}\n`;
}

export async function generateWorkspaceEvidenceJson(params: {
  runs: AssessmentRun[];
  findings: SecurityFinding[];
  recommendations: DefensiveRecommendation[];
  auditEntries: AuditEntry[];
  exportedAt?: string;
}): Promise<string> {
  const { runs, findings, recommendations, auditEntries } = params;
  const exportedAt = params.exportedAt ?? new Date().toISOString();
  const chainResult = await verifyAuditChain(auditEntries);
  const headHash =
    auditEntries.length > 0
      ? auditEntries[auditEntries.length - 1].entryHash
      : 'GENESIS';

  const riskSummaries = runs.map((run) => {
    const scopedFindings = findings.filter((f) => f.assessmentId === run.id);
    const scopedRecs = recommendations.filter((r) => r.assessmentId === run.id);
    return {
      assessment_id: run.id,
      target: run.target,
      mode: run.mode,
      authorization_ref: run.authorizationRef || 'N/A',
      status: run.status,
      created_at: run.createdAt,
      summary: run.summary,
      ...buildRiskSummaryBlock(run, scopedFindings, scopedRecs),
    };
  });

  const orderedAudit = [...auditEntries].sort((a, b) => a.seq - b.seq);
  const evidence = {
    assessment_count: runs.length,
    risk_summaries: riskSummaries,
    findings: findings.map(formatFindingForEvidence),
    recommendations: recommendations.map(formatRecommendationForEvidence),
    audit_logs: orderedAudit.map(formatAuditEntryForEvidence),
  };

  const payloadDigest = await digestHex(canonicalJson(evidence));

  const envelope = {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    framework: 'DRACO10101 Multi-Agent Cyber Defence Framework',
    export_type: 'workspace_evidence_bundle',
    exported_at: exportedAt,
    integrity: {
      algorithm: payloadDigest.algorithm,
      canonicalization: 'json-sort-keys-compact-utf8',
      payload_digest: payloadDigest.hex,
      audit_chain: {
        verified: chainResult.valid,
        total_entries: chainResult.count,
        matched_entries: orderedAudit.length,
        head_hash: headHash,
        message: chainResult.message,
      },
    },
    evidence,
  };

  return `${JSON.stringify(envelope, null, 2)}\n`;
}

export function buildAssessmentId(): string {
  return shortId('asm');
}
