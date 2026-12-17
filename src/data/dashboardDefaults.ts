import { LocalNote, SoftwareProject, TechnicalSkill } from '../types/dashboard';

export const DEFAULT_PROJECTS: SoftwareProject[] = [
  {
    id: 'prj-defence-core-v1',
    name: 'DRACO10101 Multi-Agent Cyber Defence (Core v1.0)',
    status: 'Active',
    platform: 'Web / Cross-Platform',
    mode: 'ENGINEER',
    localPath: '~/DRACO10101/autonomous-cyber-lab',
    backupPath: 'C:\\DracoLab\\Backups\\autonomous-cyber-lab',
    summary:
      'Offline-first, human-approved multi-agent defensive assessment framework with SQLite knowledge base, SHA-256 audit chain, strict HTTP security headers, WebView hardening, and draco-guard.',
    documentation:
      '## Core v1.0 Architecture\n- 12-node pipeline with Scope & Permission Controller (fail-closed) and mandatory Human Approval Gate.\n- 8 specialised defensive agents (investigation and recommendation only).\n- Runs Termux-first with pure Python 3.11+ stdlib + SQLite (no AI API or Docker required), portable to Windows via pathlib.Path.\n- Optional FastAPI server binds to 127.0.0.1:8000 with strict CSP, HSTS, Permissions-Policy, and memory-bounded DracoGuard.',
    updatedAt: '2026-12-17',
    deadline: '2026-12-24',
    progress: 85,
    milestones: [
      {
        id: 'ms-def-1',
        title: 'Python stdlib + SQLite Core v1.0 & unit tests',
        targetDate: '2026-12-17',
        completed: true,
      },
      {
        id: 'ms-def-2',
        title: 'CSP headers, Android WebView & draco-guard integrated',
        targetDate: '2026-12-17',
        completed: true,
      },
      {
        id: 'ms-def-3',
        title: 'Live interactive Cyber Defence dashboard & installer',
        targetDate: '2026-12-17',
        completed: true,
      },
      {
        id: 'ms-def-4',
        title: 'Verify setup_draco_core.py on Termux & Windows',
        targetDate: '2026-12-24',
        completed: false,
      },
    ],
  },
  {
    id: 'prj-draco-cyberlab',
    name: 'Draco10101 Cyber Lab & Public Portfolio',
    status: 'Active',
    platform: 'Web / Cross-Platform',
    mode: 'BUILDER',
    localPath: '~/Git/Draco10101-CyberLab',
    backupPath: 'C:\\DracoLab\\Backups\\Draco10101-CyberLab',
    summary:
      'Green cyber-and-dragon technical portfolio and offline documentation hub published at draco10101.github.io/Draco-Website/ and widahitdigital.ing.ng.',
    documentation:
      '## Public Footprint\n- Published Site: https://draco10101.github.io/Draco-Website/\n- Redirect Domain: https://widahitdigital.ing.ng\n- Repository: https://github.com/juanclauded1998100210/Draco10101-CyberLab\n\n## Design & Privacy Rules\n- Use the DRACO10101 logo emblem rather than a personal photo.\n- Exclude personal name and location from public-facing materials.\n- Keep assets lightweight so pages load reliably on Chrome, Firefox, and Mobicel P12.',
    updatedAt: '2026-11-28',
    deadline: '2026-12-10',
    progress: 82,
    milestones: [
      {
        id: 'ms-draco-1',
        title: 'Emblem branding & privacy audit',
        targetDate: '2026-11-20',
        completed: true,
      },
      {
        id: 'ms-draco-2',
        title: 'Offline dashboard & charts release',
        targetDate: '2026-11-28',
        completed: true,
      },
      {
        id: 'ms-draco-3',
        title: 'GitHub Pages static mirror verification',
        targetDate: '2026-12-10',
        completed: false,
      },
    ],
  },
  {
    id: 'prj-tecra-toolkit',
    name: 'Tecra A9 Windows 8.1 Reversible Toolkit',
    status: 'Active',
    platform: 'Windows 8.1 (Tecra A9)',
    mode: 'ENGINEER',
    localPath: 'C:\\DracoLab\\Win81-Toolkit',
    backupPath: 'D:\\DracoBackups\\Win81-Toolkit',
    summary:
      'Reversible service tuning, startup management, disk/USB diagnostics, and task profiles (Browsing, Coding, TikTok, YouTube, Normal) with Profile Restoration.',
    documentation:
      '## Target Hardware\n- Toshiba Tecra A9 · Core2 Duo T7500 · 2 GB RAM · 320 GB HDD\n- OS: Windows 8.1 Enterprise N 32-bit (Chrome primary, Firefox secondary)\n- Rescue ISO: antiX 26.1 x64 ISO on bootable media\n\n## Safety Workflow\n1. Export current service states before switching to Browsing, Coding, TikTok, or YouTube profiles.\n2. Run read-only disk and USB diagnostics first.\n3. Use Profile Restoration to revert back to the Normal baseline cleanly.',
    updatedAt: '2026-11-27',
    deadline: '2026-12-05',
    progress: 70,
    milestones: [
      {
        id: 'ms-tecra-1',
        title: 'Baseline service CSV snapshot script',
        targetDate: '2026-11-22',
        completed: true,
      },
      {
        id: 'ms-tecra-2',
        title: 'Browsing, Coding & Media profiles tested',
        targetDate: '2026-11-27',
        completed: true,
      },
      {
        id: 'ms-tecra-3',
        title: 'Read-only USB & SMART bundle finalized',
        targetDate: '2026-12-05',
        completed: false,
      },
    ],
  },
  {
    id: 'prj-termux-shizuku',
    name: 'Mobicel P12 Termux + Shizuku + draco-qwen',
    status: 'Active',
    platform: 'Android / Termux (Mobicel P12)',
    mode: 'RESEARCH',
    localPath: '~/Git/Shizuku-API',
    backupPath: '~/DracoBackups/termux-configs',
    summary:
      'Lightweight ARM32 Termux diagnostics, rish Shizuku shell integration, MacroDroid / Termux:API hooks, and local llama.cpp Qwen2.5-0.5B endpoint.',
    documentation:
      '## Target Device\n- Mobicel P12 · Android 14 · 32-bit ARM · 32 GB internal storage\n\n## Key Components\n- ~/Git/Shizuku-API & rish -c id verification\n- ~/llama.cpp serving Qwen2.5-0.5B-Instruct Q4_K_M at 127.0.0.1:8080\n- Alias: draco-qwen (context 512, 2 threads) to respect memory constraints\n- Shell rule: Never modify Zsh or Powerlevel10k configuration automatically.',
    updatedAt: '2026-11-26',
    deadline: '2026-12-18',
    progress: 58,
    milestones: [
      {
        id: 'ms-termux-1',
        title: 'Shizuku rish non-root verification',
        targetDate: '2026-11-21',
        completed: true,
      },
      {
        id: 'ms-termux-2',
        title: 'Qwen2.5-0.5B 2-thread tuning on ARM32',
        targetDate: '2026-11-26',
        completed: true,
      },
      {
        id: 'ms-termux-3',
        title: 'MacroDroid & Termux:API alert triggers',
        targetDate: '2026-12-18',
        completed: false,
      },
    ],
  },
  {
    id: 'prj-bianca-site',
    name: 'Bianca Design & Marketing Web Presence',
    status: 'Paused',
    platform: 'Web / Cross-Platform',
    mode: 'BUILDER',
    localPath: 'C:\\DracoLab\\Bianca-Design-Marketing',
    backupPath: 'D:\\DracoBackups\\Bianca-Site',
    summary:
      'Clean navy-and-gold visual design site paired with @bianca_ads_and_marketing social branding.',
    documentation:
      '## Visual Direction\n- Palette: Deep Navy canvas with refined Gold accents.\n- Instagram Reference: @bianca_ads_and_marketing\n- Focus: Clear service presentation, fast static HTML/CSS delivery, and mobile legibility.',
    updatedAt: '2026-11-22',
    deadline: '2026-12-28',
    progress: 40,
    milestones: [
      {
        id: 'ms-bianca-1',
        title: 'Navy & gold responsive grid layout',
        targetDate: '2026-11-18',
        completed: true,
      },
      {
        id: 'ms-bianca-2',
        title: 'Service catalog & inquiry copy review',
        targetDate: '2026-12-14',
        completed: false,
      },
      {
        id: 'ms-bianca-3',
        title: 'Static production bundle deployment',
        targetDate: '2026-12-28',
        completed: false,
      },
    ],
  },
];

export const DEFAULT_SKILLS: TechnicalSkill[] = [
  {
    id: 'skl-win-81',
    name: 'Windows 8.1 / Desktop Troubleshooting & Installs',
    category: 'Windows & Hardware',
    stage: 'Dependable',
    lastPracticed: '2026-11-28',
    notes: 'Reversible service management, startup audits, driver checks, and clean OS installs on 2 GB RAM hardware.',
  },
  {
    id: 'skl-pc-repair',
    name: 'PC Hardware Repair, Upgrades & antiX Rescue',
    category: 'Windows & Hardware',
    stage: 'Dependable',
    lastPracticed: '2026-11-25',
    notes: 'HDD/RAM diagnostics, USB recovery workflows, and antiX 26.1 x64 live troubleshooting.',
  },
  {
    id: 'skl-termux-shizuku',
    name: 'Termux, Shizuku (rish) & Termux:API Automation',
    category: 'Termux & Android',
    stage: 'Practicing',
    lastPracticed: '2026-11-27',
    notes: 'Shell diagnostics on Android 14 ARM32, MacroDroid triggers, and ~/llama.cpp draco-qwen local inference.',
  },
  {
    id: 'skl-net-triage',
    name: 'LAN, DNS & Low-Bandwidth Network Diagnostics',
    category: 'Networking',
    stage: 'Dependable',
    lastPracticed: '2026-11-26',
    notes: 'IPv4 CIDR subnet checks, bounded ICMP tests, and pre-change netsh snapshots.',
  },
  {
    id: 'skl-web-vanilla',
    name: 'HTML, CSS, Vanilla JS & Website Maintenance',
    category: 'Web & Automation',
    stage: 'Dependable',
    lastPracticed: '2026-11-28',
    notes: 'Static sites (GitHub Pages, custom domains), offline browser tools, and localStorage persistence.',
  },
  {
    id: 'skl-pwsh-bash',
    name: 'PowerShell (PC) & POSIX Shell Scripting',
    category: 'Web & Automation',
    stage: 'Practicing',
    lastPracticed: '2026-11-27',
    notes: 'Inspect-first scripts that back up existing files/services before applying reversible changes.',
  },
  {
    id: 'skl-def-scope',
    name: 'Multi-Agent Defensive Pipeline & Scope Control',
    category: 'Cyber Defence & Security',
    stage: 'Practicing',
    lastPracticed: '2026-12-17',
    notes: 'Fail-closed target authorisation, 4 operating modes (OFFLINE/RESEARCH/DEFENCE/LAB), and human approval gates before any change.',
  },
  {
    id: 'skl-def-headers',
    name: 'HTTP Security Headers & Strict CSP Hardening',
    category: 'Cyber Defence & Security',
    stage: 'Practicing',
    lastPracticed: '2026-12-17',
    notes: 'Configured strict CSP (script-src self, style-src self, frame-ancestors none), HSTS, nosniff, Referrer-Policy, and Permissions-Policy.',
  },
  {
    id: 'skl-def-webview',
    name: 'Android WebView Sandboxing & Mixed-Content Locks',
    category: 'Cyber Defence & Security',
    stage: 'Practicing',
    lastPracticed: '2026-12-17',
    notes: 'Hardened WebSettings disabling file/content/universal URL access and blocking mixed HTTP content inside Android wrappers.',
  },
  {
    id: 'skl-def-guard',
    name: 'Edge Rate-Limiting & Trap-Path Guarding (draco-guard)',
    category: 'Cyber Defence & Security',
    stage: 'Practicing',
    lastPracticed: '2026-12-17',
    notes: 'Memory-bounded per-IP request/path counters, path-traversal/encoding normalization, suspicious user-agent filtering, and anti-spoofing proxy defaults.',
  },
  {
    id: 'skl-def-audit-chain',
    name: 'SHA-256 Hash-Chained Audit Logging',
    category: 'Cyber Defence & Security',
    stage: 'Dependable',
    lastPracticed: '2026-12-17',
    notes: 'Tamper-evident sequential audit entries linked by SHA-256 digest in both SQLite (BEGIN IMMEDIATE + lock) and browser Web Crypto.',
  },
  {
    id: 'skl-def-redaction',
    name: 'Secret Redaction & Safe Report Escaping',
    category: 'Cyber Defence & Security',
    stage: 'Dependable',
    lastPracticed: '2026-12-17',
    notes: 'Redacting API keys/tokens during config audits, excluding raw private uploads from dist builds, and HTML-escaping exported reports.',
  },
  {
    id: 'skl-code-audit',
    name: 'Static Code Auditing & Duplication Cleanup',
    category: 'Web & Automation',
    stage: 'Practicing',
    lastPracticed: '2026-12-17',
    notes: 'Tracing unused files, consolidating repeated localStorage/download/clipboard helpers, closing SQLite descriptors, and catching cross-platform bugs.',
  },
  {
    id: 'skl-lowram-pwa',
    name: 'Low-RAM PWA & Image Asset Optimization',
    category: 'Web & Automation',
    stage: 'Dependable',
    lastPracticed: '2026-12-17',
    notes: 'Progressive JPEG resizing, EXIF stripping, lazy image decoding, removing costly backdrop-blur compositing, and offline service worker caching.',
  },
  {
    id: 'skl-py-packaging',
    name: 'Python Stdlib & Cross-Platform Packaging',
    category: 'Termux & Android',
    stage: 'Practicing',
    lastPracticed: '2026-12-17',
    notes: 'Zero-dependency pathlib.Path architecture for Android Termux and Windows, plus base64-encoded path-confined self-extracting installers.',
  },
  {
    id: 'skl-en-localization',
    name: 'Technical Documentation & English Localization Review',
    category: 'Web & Automation',
    stage: 'Dependable',
    lastPracticed: '2026-12-17',
    notes: 'Scanning source code and reference guides for non-English entries, reconciling duplicate bilingual READMEs, and keeping documentation unified in English.',
  },
];

export const DEFAULT_NOTES: LocalNote[] = [
  {
    id: 'note-workflow-rules',
    title: 'DRACO10101 Inspect-First & Reversible Standard',
    topic: 'Operations',
    mode: 'ADMIN',
    pinned: true,
    updatedAt: '2026-11-28',
    body:
      '1. Assume Android on Termux unless working explicitly on PC (PowerShell / pwsh).\n' +
      '2. Inspect existing files and settings before changing anything.\n' +
      '3. Back up state (services CSV, registry export, or file copy) prior to edits.\n' +
      '4. Never alter Zsh or Powerlevel10k configs unless explicitly intended.\n' +
      '5. Verify outcome and keep rollback command ready.',
  },
  {
    id: 'note-draco-qwen',
    title: 'Mobicel P12 llama.cpp (draco-qwen) Launch Reference',
    topic: 'Termux & Shizuku',
    mode: 'RESEARCH',
    pinned: true,
    updatedAt: '2026-11-27',
    body:
      'Device: Mobicel P12 (Android 14, 32-bit ARM, 32 GB storage)\n' +
      'Model: Qwen2.5-0.5B-Instruct Q4_K_M\n' +
      'Endpoint: http://127.0.0.1:8080 (alias: draco-qwen)\n' +
      'Safe limits: context 512, 2 threads — avoids OOM on 32-bit ARM.\n' +
      'Shizuku check: rish -c id (ensure authorized app permissions are verified first).',
  },
  {
    id: 'note-tecra-profiles',
    title: 'Tecra A9 2 GB RAM Profile Switching Plan',
    topic: 'PowerShell & PC',
    mode: 'ENGINEER',
    pinned: false,
    updatedAt: '2026-11-26',
    body:
      'Profiles: Browsing · Coding · TikTok · YouTube · Normal · Profile Restoration\n' +
      'Primary browser: Chrome | Secondary: Firefox\n' +
      'Always snapshot running services to C:\\DracoLab\\services-baseline.csv before applying a lean profile, then use Profile Restoration to bring services back to Normal.',
  },
  {
    id: 'note-audit-standards',
    title: 'Whole-App Audit, Asset Optimization & Privacy Baseline',
    topic: 'Operations',
    mode: 'ENGINEER',
    pinned: true,
    updatedAt: '2026-12-17',
    body:
      '• Unreferenced raw uploaded attachments are excluded from dev serving and production dist builds.\n' +
      '• Active lab images are optimized progressive JPEGs (~315 KB total) with lazy async decoding and no backdrop-blur overhead.\n' +
      '• SQLite KnowledgeBase uses explicit connection-closing context managers with busy_timeout and locked BEGIN IMMEDIATE audit writes.\n' +
      '• All 12 bilingual MacroDroid READMEs were verified in English; missing Russian-only Remote Filemanager requirements were translated into Guides & Macros.',
  },
];
