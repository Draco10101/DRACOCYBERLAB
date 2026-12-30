import type {
  LabModule,
  LabProject,
  LabTask,
  SafetyRule,
  ScopeLedgerEntry,
  SessionLogEntry,
} from '../types/cyberlab';

export const PROJECT_NAMES = [
  'Autonomous Cyber Lab',
  'Widah IT Solutions',
  'Rocks Computers',
  'GPTMobile & Local AI',
  'Android Termux Engineering',
  'Windows PC Engineering',
] as const;

export const MODULE_CATEGORIES = [
  'Network Basics',
  'Linux Hardening',
  'Web Security Concepts',
  'Log Analysis',
  'Malware Triage Concepts',
  'Defensive Scripting',
  'Documentation & Governance',
] as const;

export const DEFAULT_LAB_PROJECTS: LabProject[] = [
  {
    id: 'proj-autonomous-cyber-lab',
    name: 'Autonomous Cyber Lab',
    description: 'Offline-first defensive workflows, scope gates, and study documentation.',
    status: 'Active',
  },
  {
    id: 'proj-widah-it',
    name: 'Widah IT Solutions',
    description: 'IT service operations, baseline checklists, and client support notes.',
    status: 'Planning',
  },
  {
    id: 'proj-rocks-computers',
    name: 'Rocks Computers',
    description: 'Website planning, diagnostics templates, and security hardening basics.',
    status: 'Active',
  },
  {
    id: 'proj-gptmobile-local-ai',
    name: 'GPTMobile & Local AI',
    description: 'Lightweight local inference testing and prompt safety evaluation.',
    status: 'Paused',
  },
  {
    id: 'proj-android-termux',
    name: 'Android Termux Engineering',
    description: 'Lean mobile shell tooling, script hygiene, and offline study workflows.',
    status: 'Active',
  },
  {
    id: 'proj-windows-pc',
    name: 'Windows PC Engineering',
    description: 'Desktop and low-RAM laptop maintenance, package management, and hardening.',
    status: 'Active',
  },
];

// Start with exactly 3 placeholder modules — no invented results or certifications.
export const DEFAULT_LAB_MODULES: LabModule[] = [
  {
    id: 'mod-example-1',
    title: 'Example module 1',
    category: 'Network Basics',
    difficulty: 'Beginner',
    status: 'Not Started',
    notes: 'Placeholder entry. Replace with your own study objectives and lab notes.',
  },
  {
    id: 'mod-example-2',
    title: 'Example module 2',
    category: 'Linux Hardening',
    difficulty: 'Intermediate',
    status: 'Not Started',
    notes: 'Placeholder entry. Track configuration checks and documentation steps here.',
  },
  {
    id: 'mod-example-3',
    title: 'Example module 3',
    category: 'Log Analysis',
    difficulty: 'Beginner',
    status: 'Not Started',
    notes: 'Placeholder entry. Record defensive log review practice notes here.',
  },
];

export const DEFAULT_LAB_TASKS: LabTask[] = [];

export const DEFAULT_SESSION_LOGS: SessionLogEntry[] = [];

// Exact safety rules checklist specified in the brief.
export const SAFETY_RULES: SafetyRule[] = [
  {
    id: 'rule-authorized-only',
    text: 'Only test systems I own or have written authorization to test.',
  },
  {
    id: 'rule-isolated-lab',
    text: 'Use isolated lab networks or virtual machines.',
  },
  {
    id: 'rule-record-activity',
    text: 'Record what I did and when.',
  },
  {
    id: 'rule-stop-and-ask',
    text: 'Stop and ask if unsure whether something is authorized.',
  },
];

export const DEFAULT_SCOPE_LEDGER: ScopeLedgerEntry[] = [
  {
    id: 'scope-mchost-2026-12-28',
    date: '2026-12-28',
    project: 'draco',
    category: 'scope_check',
    target: 'mchost.ru',
    steps: 'Verified authorization gates before any testing.',
    result: 'Blocked — awaiting written scope confirmation and safe harbor.',
    status: 'blocked',
  },
  {
    id: 'scope-bugbounty-2026-12-28',
    date: '2026-12-28',
    project: 'gptmobile',
    category: 'scope_check',
    target: 'bugbounty.fyi',
    steps: 'Reviewed program summary notes; live /security page still needs direct check.',
    result: 'Pending direct policy verification on bugbounty.fyi/security.',
    status: 'planned',
  },
  {
    id: 'scope-selfaudit-2026-12-28',
    date: '2026-12-28',
    project: 'windows',
    category: 'self_audit',
    target: 'DRACO10101 / Widah / Rocks Computers',
    steps: 'Queued Step 1 read-only hygiene review pending local path or live URL.',
    result: 'Ready to begin once target folder or URL is provided.',
    status: 'planned',
  },
];

export const ASSISTANT_STARTER_PROMPTS = [
  'Explain least-privilege principles in plain language.',
  'Help me draft a study checklist for Log Analysis.',
  'Draft a lightweight Wazuh + Suricata lab plan for an isolated VM.',
  'Explain the difference between HTTPS, TLS, and certificate pinning.',
] as const;
