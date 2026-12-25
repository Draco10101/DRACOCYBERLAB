import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCheck2,
  Lock,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { ResilientImage } from './ResilientImage';

const ORIGIN_HERO_IMAGE = '/src/assets/images/cyber_lab_origin_1798161737831.jpg';

interface Chapter {
  id: string;
  number: string;
  title: string;
  summary: string;
  body: string[];
  principle: string;
}

const CHAPTERS: Chapter[] = [
  {
    id: 'constraint',
    number: '01',
    title: 'The Constraint That Shaped Everything',
    summary: 'Built for everyday hardware instead of heavy cloud stacks.',
    body: [
      'Most security labs start with racks of virtual machines, sprawling containers, and bloated dashboards. DRACO10101 started from the opposite reality: constraint-driven engineering—getting disciplined, repeatable defensive workflows to run cleanly across a main Windows desktop, a 32-bit Toshiba Tecra A9 (2 GB RAM), and Android Termux.',
      'The first rule became simple: if a tool needs Docker, background daemons, or a live internet connection just to inspect logs or verify a configuration, it does not belong in the core. Lean tools boot faster, fail predictably, are easier to audit line by line, and stay dependable offline.',
    ],
    principle: 'Pure stdlib Python core · Zero Docker · Offline-first by default',
  },
  {
    id: 'guardrails',
    number: '02',
    title: 'Guardrails Before Automation',
    summary: 'Clear boundaries keep autonomous agents disciplined and safe.',
    body: [
      'An autonomous cyber lab can easily become a reckless one if agents are allowed to roam or alter machines unattended. From day one, Core v1.0 was engineered around hard defensive boundaries.',
      'Every remediation suggestion is queued for human approval, target runs require a documented non-expired authorization reference, the core avoids shell execution entirely, and exported reports carry SHA-256 verification envelopes so saved evidence can be checked offline later.',
    ],
    principle: 'Scope Controller · Human Approval Gate · Zero shell execution',
  },
  {
    id: 'evolution',
    number: '03',
    title: 'From Scripts to a Unified Workspace',
    summary: 'One modular platform spanning terminal checks, UI tools, and backups.',
    body: [
      'What started as pure Python scripts and a loopback-only health monitor grew into a modular workspace: a code-split dark emerald PWA dashboard, side-by-side run comparison, offline SHA-256 evidence verification, historical risk trend charts, and reversible utilities for Windows and Termux.',
      'Optional local llama.cpp log-triage chat keeps auto-redacted history locally, the Rocks Computers view organizes launch tasks, diagnostics, quotes, and copy with optional server-proxied Gemini drafts, and Google Drive integration provides user-confirmed cloud backups.',
    ],
    principle: 'Python Core · Lazy-loaded PWA · Local triage · Optional cloud sync',
  },
  {
    id: 'ethos',
    number: '04',
    title: 'What It Stands For',
    summary: 'Small, sharp, reversible instruments with a verifiable trail.',
    body: [
      'DRACO10101 is not about chasing flashy complexity. It is about respecting hardware limits, keeping humans firmly in command of every change, and leaving a clear, checkable record behind every decision.',
      'Whether verifying a single laptop config or launching a hardened small-business website under Rocks Computers, the same engineering discipline carries through from terminal to browser.',
    ],
    principle: 'Verify first · Keep changes reversible · Leave clear evidence',
  },
];

const SAFEGUARDS = [
  {
    title: 'Scope Controller',
    detail: 'Blocks any target without an active, non-expired, documented authorization reference.',
    icon: Lock,
  },
  {
    title: 'Human Approval Gate',
    detail: 'Queues every defensive recommendation as pending_approval—nothing modifies a system unattended.',
    icon: ShieldCheck,
  },
  {
    title: 'Zero Shell Execution',
    detail: 'No subprocess, os.system, eval, or exec calls across the Python core or health monitor.',
    icon: Terminal,
  },
  {
    title: 'Tamper-Evident Evidence',
    detail: 'JSON exports include SHA-256 verification envelopes that can be checked offline anytime.',
    icon: FileCheck2,
  },
];

const QUICK_COMMANDS = [
  {
    id: 'cmd-tests',
    label: 'Run Core Tests (Termux / Linux)',
    command: 'cd DRACO10101/autonomous-cyber-lab && python3 -m unittest discover -s tests -v',
  },
  {
    id: 'cmd-offline',
    label: 'Offline Coordinator Run + Markdown Export',
    command: 'python3 -m agents.coordinator --target tecra-a9-lab --mode OFFLINE --export-md',
  },
  {
    id: 'cmd-monitor',
    label: 'Loopback Health & Audit Chain Check',
    command: 'python3 DRACO10101/autonomous-cyber-lab/backend_monitor.py --url http://127.0.0.1:8000/api/health --health',
  },
];

function buildOriginMarkdown(): string {
  const lines = [
    '# The Birth of an Autonomous Cyber Lab',
    '',
    'Independent, offline-first defensive engineering by DRACO10101.',
    '',
    ...CHAPTERS.flatMap((c) => [
      `## ${c.number}. ${c.title}`,
      '',
      ...c.body.flatMap((p) => [p, '']),
      `> ${c.principle}`,
      '',
    ]),
    '## Core Guardrails',
    '',
    ...SAFEGUARDS.map((s) => `- **${s.title}**: ${s.detail}`),
    '',
    '## Quick Start',
    '',
    ...QUICK_COMMANDS.flatMap((q) => [`### ${q.label}`, '```bash', q.command, '```', '']),
  ];
  return lines.join('\n');
}

export function OriginStorySection() {
  const [activeChapterId, setActiveChapterId] = useState<string>(CHAPTERS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeChapter =
    CHAPTERS.find((c) => c.id === activeChapterId) ?? CHAPTERS[0];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadMarkdown = () => {
    const md = buildOriginMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'the-birth-of-an-autonomous-cyber-lab.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <section className="bg-[#121815] border border-[#233029] rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-mono text-emerald-400">
                DRACO10101 · Origin Manifesto
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#EEF4F0] text-balance">
                The Birth of an Autonomous Cyber Lab
              </h2>
              <p className="text-sm text-[#C4D3CA] leading-relaxed max-w-xl">
                How constraint-driven engineering across a Windows desktop, a 2 GB Toshiba Tecra A9, and Android Termux shaped an offline-first defensive framework with strict human-in-the-loop guardrails.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => void handleCopy('origin-md', buildOriginMarkdown())}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedId === 'origin-md' ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Copied Markdown
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Story (.md)
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                Download .md
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[220px] lg:min-h-[280px] bg-[#0B0F0D] border-t lg:border-t-0 lg:border-l border-[#233029] relative overflow-hidden">
            <ResilientImage
              src={ORIGIN_HERO_IMAGE}
              alt="Minimalist dark emerald workstation representing the DRACO10101 autonomous cyber lab"
              fallbackTitle="DRACO10101"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2">
          {CHAPTERS.map((chapter) => {
            const active = chapter.id === activeChapter.id;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => setActiveChapterId(chapter.id)}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#18201B] border-emerald-500/60 text-[#EEF4F0]'
                    : 'bg-[#121815] border-[#233029] text-[#C4D3CA] hover:border-emerald-500/30'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono mb-1">
                  <span className={active ? 'text-emerald-400' : 'text-[#6E8377]'}>
                    {chapter.number}
                  </span>
                  <span className="truncate font-sans font-semibold text-sm text-[#EEF4F0]">
                    {chapter.title}
                  </span>
                </div>
                <p className="text-xs text-[#9FB0A6] leading-relaxed">
                  {chapter.summary}
                </p>
              </button>
            );
          })}
        </div>

        <article className="lg:col-span-8 bg-[#121815] border border-[#233029] rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs font-mono text-emerald-400 tabular-nums">
              Chapter {activeChapter.number} of 04
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#EEF4F0]">
              {activeChapter.title}
            </h3>
            <div className="space-y-4 text-sm sm:text-[15px] text-[#C4D3CA] leading-relaxed">
              {activeChapter.body.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>

          <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg px-4 py-3 text-xs font-mono text-emerald-400">
            {activeChapter.principle}
          </div>
        </article>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SAFEGUARDS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-2.5"
            >
              <Icon className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-[#EEF4F0]">
                {item.title}
              </h3>
              <p className="text-xs text-[#9FB0A6] leading-relaxed">
                {item.detail}
              </p>
            </div>
          );
        })}
      </section>

      <section className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#EEF4F0]">
            Run the Core Locally
          </h3>
          <p className="text-xs text-[#9FB0A6]">
            Verified stdlib commands from the autonomous cyber lab repository.
          </p>
        </div>

        <div className="space-y-2.5">
          {QUICK_COMMANDS.map((entry) => (
            <div
              key={entry.id}
              className="bg-[#0B0F0D] border border-[#233029] rounded-lg px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs text-[#9FB0A6]">{entry.label}</div>
                <code className="block text-xs font-mono text-emerald-300 truncate">
                  {entry.command}
                </code>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(entry.id, entry.command)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                {copiedId === entry.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
