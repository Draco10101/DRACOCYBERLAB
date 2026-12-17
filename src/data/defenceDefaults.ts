import {
  AdvisoryEntry,
  AgentRoleSpec,
  AssetRecord,
  DefenceMode,
  DevelopmentPhase,
  ScopeRule,
} from '../types/defence';

export const DEFENCE_MODES: Array<{
  id: DefenceMode;
  label: string;
  description: string;
}> = [
  {
    id: 'OFFLINE',
    label: 'OFFLINE',
    description: 'Analyse locally supplied files, logs, and configs with zero external calls.',
  },
  {
    id: 'RESEARCH',
    label: 'RESEARCH',
    description: 'Organise local or imported vulnerability advisories and compare versions.',
  },
  {
    id: 'DEFENCE',
    label: 'DEFENCE',
    description: 'Review approved owner-managed systems and queue hardening plans.',
  },
  {
    id: 'LAB',
    label: 'LAB',
    description: 'Run controlled defensive checks against deliberately isolated training hosts.',
  },
];

export const ARCHITECTURE_NODES: AgentRoleSpec[] = [
  {
    id: 'dashboard',
    code: 'U',
    name: 'DRACO10101 Dashboard',
    tier: 'Entry',
    responsibility: 'Operator entry point for selecting targets, supplying logs or configs, reviewing approvals, and reading reports.',
    inputs: 'Target selection, operating mode, supplied logs/configs, approval decisions.',
    outputs: 'Structured assessment requests and exported Markdown/HTML/PDF reports.',
    boundary: 'Runs offline-first in the browser or against 127.0.0.1 FastAPI.',
  },
  {
    id: 'coordinator',
    code: 'C',
    name: 'Security Coordinator',
    tier: 'Control',
    responsibility: 'Assigns tasks, enforces pipeline ordering, and routes results across all specialist agents.',
    inputs: 'Assessment request from Dashboard.',
    outputs: 'Authorisation check request, agent dispatch, and saved run summary.',
    boundary: 'Cannot bypass Scope Controller or apply changes directly. Core v1.0 requires no AI API.',
  },
  {
    id: 'scope',
    code: 'S',
    name: 'Scope & Permission Controller',
    tier: 'Control',
    responsibility: 'Verifies that every assessment has documented authorisation, a valid expiry date, and a permitted mode.',
    inputs: 'Target hostname, operating mode, approved scope rules.',
    outputs: 'ALLOW / DENY gate decision and chained audit log entry.',
    boundary: 'Hard fail-closed gate. Undocumented or external targets halt immediately.',
  },
  {
    id: 'assets',
    code: 'I',
    name: 'Asset Inventory Agent',
    tier: 'Specialist',
    responsibility: 'Records approved devices, operating systems, environments, and installed software versions.',
    inputs: 'Operator-maintained device inventory and package lists.',
    outputs: 'Normalised asset snapshot for Vulnerability Intelligence.',
    boundary: 'Passive record lookup only; performs zero active network scanning.',
  },
  {
    id: 'logs',
    code: 'L',
    name: 'Log Analysis Agent',
    tier: 'Specialist',
    responsibility: 'Analyses supplied SSH, HTTP, Windows, and Draco Guard JSON logs using bounded linear rules.',
    inputs: 'Pasted or uploaded local log text (capped at 512 KB / 10,000 lines).',
    outputs: 'Timestamped, severity-tagged findings with line excerpts.',
    boundary: 'Read-only parser with linear regex patterns to prevent resource spikes.',
  },
  {
    id: 'vuln',
    code: 'V',
    name: 'Vulnerability Intelligence Agent',
    tier: 'Specialist',
    responsibility: 'Matches approved software versions against the offline advisory and CVE catalog.',
    inputs: 'Asset software packages and offline JSON advisory catalog.',
    outputs: 'Version-matched findings with CVSS metadata and remediation notes.',
    boundary: 'Matches deterministically against local catalog; no external exploitation or probing.',
  },
  {
    id: 'config',
    code: 'H',
    name: 'Configuration Audit Agent',
    tier: 'Specialist',
    responsibility: 'Audits SSH, Nginx, HTTP header, Android WebSettings, and key-value config snippets for weaknesses.',
    inputs: 'Supplied configuration text (capped at 512 KB).',
    outputs: 'Hardening findings with detected secret values automatically redacted.',
    boundary: 'Never stores raw secret values in findings or modifies configuration files.',
  },
  {
    id: 'kb',
    code: 'K',
    name: 'Shared Security Knowledge Base',
    tier: 'Knowledge',
    responsibility: 'Stores approved scopes, assets, findings, assessments, and the hash-chained audit trail.',
    inputs: 'Structured records from all four specialist agents.',
    outputs: 'Consolidated evidence store for Risk Analysis and reporting.',
    boundary: 'SQLite with parameterised queries in Python Core; LocalStorage in offline PWA.',
  },
  {
    id: 'risk',
    code: 'R',
    name: 'Risk Analysis Agent',
    tier: 'Knowledge',
    responsibility: 'Prioritises findings deterministically by weighted severity and produces deduplicated remediations.',
    inputs: 'Aggregated findings from Shared Security Knowledge Base.',
    outputs: 'Transparent 0–100 weighted risk score, tier, and ordered remediation list.',
    boundary: 'Deterministic weights (Critical 30, High 18, Medium 10, Low 4, Info 1; capped at 100).',
  },
  {
    id: 'approval',
    code: 'P',
    name: 'Human Approval Gate',
    tier: 'Governance',
    responsibility: 'Requires an explicit human Approve, Defer, or Reject decision for every proposed change.',
    inputs: 'Prioritised recommendations with rollback instructions.',
    outputs: 'Signed decision recorded in the SHA-256 hash-chained audit trail.',
    boundary: 'Mandatory stop gate. Zero autonomous remediation or shell execution.',
  },
  {
    id: 'recommendations',
    code: 'D',
    name: 'Defensive Recommendations',
    tier: 'Output',
    responsibility: 'Tracks concrete, reversible hardening steps paired with pre-change rollback notes.',
    inputs: 'Approved and pending remediation items.',
    outputs: 'Operator action queue ready for manual, verified execution.',
    boundary: 'Every item retains explicit rollback guidance and review provenance.',
  },
  {
    id: 'report',
    code: 'Q',
    name: 'Security Report Generator',
    tier: 'Output',
    responsibility: 'Produces technical assessment reports in Markdown, escaped HTML, and print-ready PDF.',
    inputs: 'Assessment summary, findings, approval decisions, and audit chain status.',
    outputs: 'Copyable Markdown, strict-CSP HTML file, and print dialog export.',
    boundary: 'All untrusted text is strictly HTML-escaped; HTML exports embed a script-free CSP.',
  },
];

export const DEFAULT_SCOPE_RULES: ScopeRule[] = [
  {
    id: 'scope-tecra-lab',
    target: 'tecra-a9-lab',
    cidrOrHost: '127.0.0.1/32',
    authorizationRef: 'AUTH-DRACO-2026-001',
    allowedModes: ['OFFLINE', 'DEFENCE', 'LAB'],
    expiresAt: '2027-12-31',
    active: true,
    notes: 'Owner-managed Windows 8.1 workstation for offline log, baseline, and package review.',
  },
  {
    id: 'scope-termux-host',
    target: 'android-termux-host',
    cidrOrHost: 'localhost',
    authorizationRef: 'AUTH-DRACO-2026-002',
    allowedModes: ['OFFLINE', 'DEFENCE', 'RESEARCH'],
    expiresAt: '2027-12-31',
    active: true,
    notes: 'Owner-managed Android Termux development workstation.',
  },
  {
    id: 'scope-isolated-lab',
    target: 'isolated-nginx-lab',
    cidrOrHost: '192.168.56.10/32',
    authorizationRef: 'AUTH-DRACO-2026-003',
    allowedModes: ['OFFLINE', 'LAB'],
    expiresAt: '2027-12-31',
    active: true,
    notes: 'Deliberately isolated host-only training target (DEFENCE mode blocked).',
  },
  {
    id: 'scope-expired-demo',
    target: 'archived-test-node',
    cidrOrHost: '192.168.56.99/32',
    authorizationRef: 'AUTH-DRACO-2025-OLD',
    allowedModes: ['LAB'],
    expiresAt: '2025-06-30',
    active: true,
    notes: 'Expired authorisation kept to verify the Scope Controller fail-closed gate.',
  },
];

export const DEFAULT_ASSETS: AssetRecord[] = [
  {
    id: 'ast-tecra-01',
    hostname: 'tecra-a9-lab',
    osName: 'Windows 8.1 Enterprise N 32-bit',
    environment: 'Legacy PC · 2 GB RAM',
    packages: [
      { name: 'Windows', version: '8.1.0' },
      { name: 'Git', version: '2.44.0' },
      { name: 'Python', version: '3.11.8' },
      { name: 'curl', version: '8.2.1' },
    ],
    notes: 'Legacy workstation with antiX 26.1 rescue fallback.',
    updatedAt: '2026-12-17',
  },
  {
    id: 'ast-termux-02',
    hostname: 'android-termux-host',
    osName: 'Android / Termux',
    environment: 'Mobile Workstation',
    packages: [
      { name: 'OpenSSH', version: '9.9.0' },
      { name: 'Python', version: '3.11.11' },
      { name: 'Git', version: '2.47.0' },
      { name: 'SQLite', version: '3.46.1' },
      { name: 'curl', version: '8.10.1' },
    ],
    notes: 'Primary low-RAM development environment.',
    updatedAt: '2026-12-17',
  },
  {
    id: 'ast-nginx-03',
    hostname: 'isolated-nginx-lab',
    osName: 'Debian 12 (Host-Only)',
    environment: 'Isolated Training Lab',
    packages: [
      { name: 'nginx', version: '1.24.0' },
      { name: 'OpenSSH', version: '9.6.0' },
      { name: 'OpenSSL', version: '3.0.5' },
      { name: 'SQLite', version: '3.40.1' },
    ],
    notes: 'Local sandbox image used strictly for defensive hardening practice.',
    updatedAt: '2026-12-17',
  },
];

export const DEFAULT_ADVISORIES: AdvisoryEntry[] = [
  {
    cve: 'CVE-2024-6387',
    product: 'openssh',
    affectedLt: '9.8.0',
    affectedGte: '8.5.0',
    severity: 'High',
    cvss: 8.1,
    title: 'OpenSSH regreSSHion signal handler race condition (glibc-based Linux)',
    remediation: 'Upgrade OpenSSH to 9.8p1 or newer and restrict SSH exposure to trusted management networks.',
    referenceUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2024-6387',
  },
  {
    cve: 'CVE-2023-38545',
    product: 'curl',
    affectedLt: '8.4.0',
    severity: 'Critical',
    cvss: 9.8,
    title: 'curl SOCKS5 heap buffer overflow',
    remediation: 'Upgrade curl and libcurl to 8.4.0 or later via pkg upgrade or vendor packages.',
    referenceUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2023-38545',
  },
  {
    cve: 'CVE-2024-32002',
    product: 'git',
    affectedLt: '2.45.1',
    severity: 'High',
    cvss: 9.0,
    title: 'Git recursive clone symlink handling on case-insensitive filesystems',
    remediation: 'Update Git to 2.45.1 or newer, especially on Windows hosts, and disable core.symlinks when unused.',
    referenceUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2024-32002',
  },
  {
    cve: 'CVE-2022-3602',
    product: 'openssl',
    affectedLt: '3.0.7',
    affectedGte: '3.0.0',
    severity: 'High',
    cvss: 7.5,
    title: 'OpenSSL X.509 email address buffer overrun',
    remediation: 'Update OpenSSL 3.0.x libraries to 3.0.7 or newer.',
    referenceUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2022-3602',
  },
  {
    cve: 'CVE-2023-44487',
    product: 'nginx',
    affectedLt: '1.25.3',
    severity: 'Medium',
    cvss: 7.5,
    title: 'HTTP/2 Rapid Reset denial-of-service exposure',
    remediation: 'Upgrade nginx to a patched release (1.25.3+ or distro-patched 1.24) and enforce keepalive_requests limits.',
    referenceUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2023-44487',
  },
  {
    cve: 'CVE-2024-6232',
    product: 'python',
    affectedLt: '3.11.10',
    severity: 'Medium',
    cvss: 7.5,
    title: 'CPython tarfile header parsing regular expression backtracking',
    remediation: 'Upgrade Python to the latest patched 3.11 or 3.12 release before extracting untrusted tar archives.',
    referenceUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2024-6232',
  },
  {
    cve: 'CVE-2023-7104',
    product: 'sqlite',
    affectedLt: '3.44.0',
    severity: 'Medium',
    cvss: 7.3,
    title: 'SQLite session extension heap-buffer-overflow on malformed input',
    remediation: 'Update SQLite to 3.44.0 or newer and avoid applying untrusted changeset files.',
    referenceUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2023-7104',
  },
  {
    cve: 'EOL-WIN81-2023',
    product: 'windows',
    affectedLt: '10.0.0',
    severity: 'High',
    cvss: 7.8,
    title: 'Operating system past vendor security support (Windows 8.1 / earlier)',
    remediation: 'Keep the host off untrusted inbound networks, disable SMBv1, maintain offline backups, and retain a supported Linux rescue option.',
  },
];

export const SAMPLE_LOGS: Record<string, { label: string; text: string }> = {
  sshAndGuard: {
    label: 'SSH + Draco Guard JSON',
    text: `Dec 17 08:01:02 isolated-nginx-lab sshd[410]: Failed password for invalid user admin from 198.51.100.14 port 51204 ssh2
Dec 17 08:01:04 isolated-nginx-lab sshd[411]: Failed password for invalid user admin from 198.51.100.14 port 51208 ssh2
Dec 17 08:01:07 isolated-nginx-lab sshd[412]: Failed password for root from 198.51.100.14 port 51212 ssh2
Dec 17 08:01:15 isolated-nginx-lab sshd[418]: Accepted password for root from 198.51.100.14 port 51230 ssh2
{"ts":"2026-12-17T08:02:11.120Z","brand":"DRACO10101","lab":"Draco Cyber Lab","severity":"HIGH","rule":"indicator_hit","ip":"203.0.113.22","path":"/.env","ua":"nuclei/3.2"}
{"ts":"2026-12-17T08:02:19.405Z","brand":"DRACO10101","lab":"Draco Cyber Lab","severity":"HIGH","rule":"agentic_burst","ip":"203.0.113.22","count":46,"uniquePaths":16,"ua":"artex-enrich/0.1"}`,
  },
  nginx: {
    label: 'Nginx Access Log',
    text: `203.0.113.8 - - [17/Dec/2026:08:04:01 +0000] "GET / HTTP/1.1" 200 1842 "-" "Mozilla/5.0"
203.0.113.8 - - [17/Dec/2026:08:04:03 +0000] "GET /wp-login.php HTTP/1.1" 404 153 "-" "Mozilla/5.0"
203.0.113.8 - - [17/Dec/2026:08:04:04 +0000] "GET /.git/config HTTP/1.1" 404 153 "-" "Mozilla/5.0"
203.0.113.9 - - [17/Dec/2026:08:04:12 +0000] "POST /api/health HTTP/1.1" 502 552 "-" "Mozilla/5.0"
203.0.113.9 - - [17/Dec/2026:08:04:13 +0000] "POST /api/health HTTP/1.1" 502 552 "-" "Mozilla/5.0"
203.0.113.9 - - [17/Dec/2026:08:04:14 +0000] "POST /api/health HTTP/1.1" 503 599 "-" "Mozilla/5.0"`,
  },
  windows: {
    label: 'Windows & Service Log',
    text: `2026-12-17 07:45:10 INFO Service Control Manager: WSearch paused under Coding profile.
2026-12-17 07:48:22 WARN PowerShell: powershell.exe -NoProfile -EncodedCommand ZQBjAGgAbwAgACcAZABlAG0AbwAnAA==
2026-12-17 07:52:09 ERROR Service Control Manager: SampleWorker service unexpectedly terminated.`,
  },
};

export const SAMPLE_CONFIGS: Record<string, { label: string; text: string }> = {
  sshNginx: {
    label: 'SSH + Nginx Baseline',
    text: `# Sample lab sshd_config excerpt
Port 22
PermitRootLogin yes
PasswordAuthentication yes
# Nginx excerpt
server_tokens on;
ssl_protocols TLSv1 TLSv1.1 TLSv1.2;
add_header Access-Control-Allow-Origin *;
DEBUG=true
DEMO_TOKEN=PLACEHOLDER_ROTATE_ME_0001`,
  },
  androidWebView: {
    label: 'Android WebView (Insecure Sample)',
    text: `WebSettings settings = webView.getSettings();
settings.setJavaScriptEnabled(true);
settings.setAllowFileAccess(true);
settings.setAllowUniversalAccessFromFileURLs(true);
settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);`,
  },
  androidWebViewHardened: {
    label: 'Android WebView (Hardened)',
    text: `WebSettings settings = webView.getSettings();
settings.setJavaScriptEnabled(true);
settings.setAllowFileAccess(false);
settings.setAllowContentAccess(false);
settings.setAllowFileAccessFromFileURLs(false);
settings.setAllowUniversalAccessFromFileURLs(false);
settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);`,
  },
};

export const DEVELOPMENT_PHASES: DevelopmentPhase[] = [
  {
    phase: 1,
    deliverable: 'Architecture and security boundaries',
    status: 'Complete (Core v1.0)',
    notes: '12-node pipeline, 4 operating modes, fail-closed Scope Controller, and Human Approval Gate defined.',
  },
  {
    phase: 2,
    deliverable: 'Project directory and backend foundation',
    status: 'Complete (Core v1.0)',
    notes: 'DRACO10101/autonomous-cyber-lab/ created with settings.json, security_policy.json, FastAPI app.py, and strict security headers.',
  },
  {
    phase: 3,
    deliverable: 'Coordinator and agent framework',
    status: 'Complete (Core v1.0)',
    notes: 'All 8 specialised Python agents implemented using pure stdlib with zero AI API or shell execution.',
  },
  {
    phase: 4,
    deliverable: 'SQLite knowledge base',
    status: 'Complete (Core v1.0)',
    notes: 'Parameterised schema.sql and db.py storing scopes, assets, assessments, findings, recommendations, and audit log.',
  },
  {
    phase: 5,
    deliverable: 'Dashboard',
    status: 'Complete (Core v1.0)',
    notes: 'Live offline-first React PWA workbench plus strict-CSP external-script standalone dashboard for FastAPI.',
  },
  {
    phase: 6,
    deliverable: 'Defensive analysis modules',
    status: 'Complete (Core v1.0)',
    notes: 'Log analyser, offline CVE version matcher, config auditor (SSH/Nginx/WebView/CSP with redaction), and Draco Guard edge rules.',
  },
  {
    phase: 7,
    deliverable: 'Human approval and audit logging',
    status: 'Complete (Core v1.0)',
    notes: 'Mandatory pending-approval queue with reviewer notes and SHA-256 hash-chained audit trail verification.',
  },
  {
    phase: 8,
    deliverable: 'Testing and documentation',
    status: 'Complete (Core v1.0)',
    notes: 'Unit tests for scope gating, secret redaction, XSS escaping, path confinement, headers, and Draco Guard plus README.md.',
  },
  {
    phase: 9,
    deliverable: 'Windows compatibility & optional AI provider',
    status: 'In Progress',
    notes: 'All paths use pathlib.Path for Windows readiness; verify uvicorn startup on Windows and attach optional local LLM later.',
  },
];

export const HARDENING_HEADERS_TEMPLATE = `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://dracocyberlab.example; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()`;

export const HARDENING_WEBVIEW_TEMPLATE = `WebSettings settings = webView.getSettings();
settings.setJavaScriptEnabled(true);
settings.setAllowFileAccess(false);
settings.setAllowContentAccess(false);
settings.setAllowFileAccessFromFileURLs(false);
settings.setAllowUniversalAccessFromFileURLs(false);
settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);`;
