export type DeviceTarget =
  | 'Toshiba Tecra A9 (PC)'
  | 'Mobicel P12 (Termux)'
  | 'Network & LAN';
export type ChangeStatus = 'Planned' | 'Applied' | 'Rolled Back';
export type RiskLevel = 'Low' | 'Moderate';

export interface ChangeLogEntry {
  id: string;
  title: string;
  device: DeviceTarget;
  status: ChangeStatus;
  risk: RiskLevel;
  backupLocation: string;
  commandOrAction: string;
  rollbackCommand: string;
  notes: string;
  updatedAt: string;
}

export interface SafeCommandTemplate {
  id: string;
  category:
    | 'PC · PowerShell & CMD'
    | 'PC · Safe Backup & Disk'
    | 'Android · Termux & Shizuku'
    | 'LAN & Connectivity';
  title: string;
  summary: string;
  mode: 'Read-Only' | 'Reversible Write';
  paramLabel: string;
  paramPlaceholder: string;
  defaultParam: string;
  buildCommand: (param: string) => string;
  buildRollback: (param: string) => string;
  safetyNote: string;
}

export interface TriageItem {
  id: string;
  platform: 'Toshiba Tecra A9 (PC)' | 'Mobicel P12 (Android)';
  label: string;
  detail: string;
  checked: boolean;
}

export interface ProjectCaseStudy {
  id: string;
  title: string;
  category: 'Windows & Hardware' | 'Termux & Android' | 'Web & Lab';
  platformLabel: string;
  environment: string;
  summary: string;
  image?: string;
  imageAlt?: string;
  externalUrl?: string;
  problem: string;
  approach: string;
  safeguards: string[];
  outcome: string;
  tools: string[];
}

export interface CompetencyChapter {
  index: string;
  title: string;
  summary: string;
  items: string[];
}

export interface WindowsProfileSpec {
  id: 'browsing' | 'coding' | 'tiktok' | 'youtube' | 'normal';
  name: 'Browsing' | 'Coding' | 'TikTok' | 'YouTube' | 'Normal';
  purpose: string;
  ramGoal: string;
  browserNote: string;
  servicesToPause: string[];
  startupNotes: string[];
}

export const DRACO_LOGO_IMAGE =
  '/src/assets/images/draco_cyber_logo_1795908196644.jpg';
export const DRACO_BACKDROP_IMAGE =
  '/src/assets/images/draco_cyber_backdrop_1795908196855.jpg';

export const PUBLIC_LINKS = {
  website: 'https://draco10101.github.io/Draco-Website/',
  domain: 'https://widahitdigital.ing.ng',
  github: 'https://github.com/juanclauded1998100210/Draco10101-CyberLab',
};

export const WINDOWS_PROFILES: WindowsProfileSpec[] = [
  {
    id: 'browsing',
    name: 'Browsing',
    purpose: 'Frees RAM on 2 GB Windows 8.1 for smooth multi-tab Chrome or Firefox reading.',
    ramGoal: 'Reserve max memory for active browser tabs',
    browserNote: 'Chrome primary (limit extensions); Firefox secondary fallback.',
    servicesToPause: ['WSearch', 'Spooler', 'SysMain'],
    startupNotes: [
      'Close background editors and local dev servers before opening heavy pages',
      'Keep only one browser window active at a time',
    ],
  },
  {
    id: 'coding',
    name: 'Coding',
    purpose: 'Keeps disk I/O quiet on the 320 GB HDD while editing scripts, HTML/CSS/JS, and documentation.',
    ramGoal: 'Reduce disk indexing spikes and media background tasks',
    browserNote: 'Use lightweight local preview tab; avoid background video streams.',
    servicesToPause: ['WSearch', 'Spooler', 'TabletInputService'],
    startupNotes: [
      'Snapshot project folder to D:\\DracoBackups before refactoring',
      'Keep offline reference docs open locally',
    ],
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    purpose: 'Prioritizes smooth short-video decoding and audio stability on Core2 Duo T7500.',
    ramGoal: 'Avoid background disk/update contention during playback',
    browserNote: 'Single Chrome tab only; disable unused tabs to prevent swap thrashing.',
    servicesToPause: ['WSearch', 'wuauserv', 'Spooler'],
    startupNotes: [
      'Ensure laptop vents sit clear for steady CPU clocks',
      'Pause background file syncs during playback',
    ],
  },
  {
    id: 'youtube',
    name: 'YouTube',
    purpose: 'Optimizes steady video streaming at 480p/720p without CPU spikes on Windows 8.1 32-bit.',
    ramGoal: 'Keep background Windows maintenance quiet during streaming',
    browserNote: 'Use Firefox or Chrome with hardware/low-overhead playback settings.',
    servicesToPause: ['WSearch', 'wuauserv', 'BITS'],
    startupNotes: [
      'Close non-essential background utilities before starting playback',
      'Run Profile Restoration afterward so Windows Update returns to baseline',
    ],
  },
  {
    id: 'normal',
    name: 'Normal',
    purpose: 'Standard everyday Windows 8.1 baseline with printing, indexing, and updates restored.',
    ramGoal: 'Balanced default configuration',
    browserNote: 'Standard Chrome & Firefox configuration.',
    servicesToPause: [],
    startupNotes: [
      'Matches the pre-change baseline exported to C:\\DracoLab\\services-baseline.csv',
    ],
  },
];

export const DEFAULT_CHANGE_LOG: ChangeLogEntry[] = [
  {
    id: 'chg-tecra-profile-01',
    title: 'Export Windows 8.1 baseline services before Coding profile switch',
    device: 'Toshiba Tecra A9 (PC)',
    status: 'Applied',
    risk: 'Low',
    backupLocation: 'C:\\DracoLab\\services-baseline.csv',
    commandOrAction:
      'Get-Service | Select-Object Name, Status, StartType | Export-Csv C:\\DracoLab\\services-baseline.csv -NoTypeInformation',
    rollbackCommand:
      'Import-Csv C:\\DracoLab\\services-baseline.csv | ForEach-Object { Set-Service -Name $_.Name -StartupType $_.StartType }',
    notes: 'Read-only export captured on Tecra A9 (2 GB RAM) prior to pausing WSearch.',
    updatedAt: '2026-11-27 10:20',
  },
  {
    id: 'chg-termux-qwen-02',
    title: 'Verify draco-qwen llama.cpp server memory footprint on Mobicel P12',
    device: 'Mobicel P12 (Termux)',
    status: 'Planned',
    risk: 'Low',
    backupLocation: '~/.bashrc alias preserved (no Zsh or Powerlevel10k changes)',
    commandOrAction:
      '~/llama.cpp/build/bin/llama-server -m ~/models/qwen2.5-0.5b-instruct-q4_k_m.gguf --host 127.0.0.1 --port 8080 -c 512 -t 2',
    rollbackCommand: 'pkill -f llama-server',
    notes: 'Keeps context at 512 and 2 threads for 32-bit ARM / 32 GB storage limits.',
    updatedAt: '2026-11-28 08:45',
  },
  {
    id: 'chg-lan-dns-03',
    title: 'Snapshot adapter config prior to static DNS test',
    device: 'Network & LAN',
    status: 'Rolled Back',
    risk: 'Moderate',
    backupLocation: 'C:\\DracoLab\\net-snapshot.txt',
    commandOrAction: 'netsh interface ip set dns "Wi-Fi" static 192.168.1.1',
    rollbackCommand: 'netsh interface ip set dns "Wi-Fi" dhcp',
    notes: 'Reverted cleanly back to DHCP after verifying gateway response.',
    updatedAt: '2026-11-26 16:15',
  },
];

export const SAFE_COMMAND_TEMPLATES: SafeCommandTemplate[] = [
  {
    id: 'pc-inspect-services',
    category: 'PC · PowerShell & CMD',
    title: 'Export running Windows services & startup types (inspect first)',
    summary: 'Saves current service state to CSV on PC before trying any Windows 8.1 profile changes.',
    mode: 'Read-Only',
    paramLabel: 'Baseline CSV path (PC)',
    paramPlaceholder: 'C:\\DracoLab\\services-baseline.csv',
    defaultParam: 'C:\\DracoLab\\services-baseline.csv',
    buildCommand: (p) =>
      `powershell -Command "Get-Service | Select-Object Name, Status, StartType | Export-Csv '${p || 'C:\\DracoLab\\services-baseline.csv'}' -NoTypeInformation"`,
    buildRollback: (p) =>
      `del "${p || 'C:\\DracoLab\\services-baseline.csv'}"`,
    safetyNote: 'Read-only PowerShell export. Leaves all Windows services untouched.',
  },
  {
    id: 'pc-sfc-verify',
    category: 'PC · PowerShell & CMD',
    title: 'Verify Windows 8.1 system files without overwriting',
    summary: 'Scans protected system files in verify-only mode and extracts [SR] log lines.',
    mode: 'Read-Only',
    paramLabel: 'Log output path (PC)',
    paramPlaceholder: 'C:\\DracoLab\\sfc-check.txt',
    defaultParam: 'C:\\DracoLab\\sfc-check.txt',
    buildCommand: (p) =>
      `sfc /verifyonly && findstr /c:"[SR]" %windir%\\Logs\\CBS\\CBS.log > "${p || 'C:\\DracoLab\\sfc-check.txt'}"`,
    buildRollback: () => 'Read-only scan; delete the exported text file when finished.',
    safetyNote: 'Uses /verifyonly instead of /scannow so no DLLs are modified automatically.',
  },
  {
    id: 'pc-robocopy-backup',
    category: 'PC · Safe Backup & Disk',
    title: 'Back up project folder with Robocopy (no /MIR deletion)',
    summary: 'Copies new or updated files to backup drive safely while skipping junction loops.',
    mode: 'Reversible Write',
    paramLabel: 'Source -> Destination (PC)',
    paramPlaceholder: 'C:\\DracoLab D:\\DracoBackups\\DracoLab',
    defaultParam: 'C:\\DracoLab D:\\DracoBackups\\DracoLab',
    buildCommand: (p) => {
      const parts = (p || 'C:\\DracoLab D:\\DracoBackups\\DracoLab').trim().split(/\s+/);
      const src = parts[0] || 'C:\\DracoLab';
      const dst = parts[1] || 'D:\\DracoBackups\\DracoLab';
      return `robocopy "${src}" "${dst}" /E /XO /R:2 /W:3 /XJ /LOG:"${dst}\\robocopy-log.txt"`;
    },
    buildRollback: () => 'Source folder is untouched. Destination copy can be removed safely.',
    safetyNote: 'Intentionally avoids /MIR so existing files on the backup drive are never purged.',
  },
  {
    id: 'pc-battery-power',
    category: 'PC · Safe Backup & Disk',
    title: 'Generate Toshiba Tecra A9 battery & power report',
    summary: 'Outputs an offline HTML report comparing design capacity vs. current charge health.',
    mode: 'Read-Only',
    paramLabel: 'Report HTML path (PC)',
    paramPlaceholder: 'C:\\DracoLab\\tecra-battery.html',
    defaultParam: 'C:\\DracoLab\\tecra-battery.html',
    buildCommand: (p) =>
      `powercfg /batteryreport /output "${p || 'C:\\DracoLab\\tecra-battery.html'}"`,
    buildRollback: (p) =>
      `del "${p || 'C:\\DracoLab\\tecra-battery.html'}"`,
    safetyNote: 'Read-only diagnostic query. View the HTML file offline in Chrome or Firefox.',
  },
  {
    id: 'termux-shizuku-check',
    category: 'Android · Termux & Shizuku',
    title: 'Inspect Shizuku rish shell access & Termux storage',
    summary: 'Verifies whether rish executes as shell user and checks remaining storage on Mobicel P12.',
    mode: 'Read-Only',
    paramLabel: 'Project directory (Termux)',
    paramPlaceholder: '~/Git/Shizuku-API',
    defaultParam: '~/Git/Shizuku-API',
    buildCommand: (p) =>
      `cd ${p || '~/Git/Shizuku-API'} && rish -c id && df -h /data/data/com.termux/files`,
    buildRollback: () => 'Read-only inspection; makes zero changes to Zsh, Powerlevel10k, or Android.',
    safetyNote: 'If Termux is not authorized in Shizuku yet, open the Shizuku app and toggle Termux permission.',
  },
  {
    id: 'termux-draco-qwen',
    category: 'Android · Termux & Shizuku',
    title: 'Start lightweight draco-qwen llama.cpp server (ARM32 safe)',
    summary: 'Serves Qwen2.5-0.5B-Instruct Q4_K_M locally on 127.0.0.1:8080 with 512 context & 2 threads.',
    mode: 'Reversible Write',
    paramLabel: 'GGUF model path (Termux)',
    paramPlaceholder: '~/models/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    defaultParam: '~/models/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    buildCommand: (p) =>
      `~/llama.cpp/build/bin/llama-server -m ${p || '~/models/qwen2.5-0.5b-instruct-q4_k_m.gguf'} --host 127.0.0.1 --port 8080 -c 512 -t 2`,
    buildRollback: () => 'pkill -f llama-server',
    safetyNote: 'Bound strictly to 127.0.0.1 with low context (512) to fit Mobicel P12 RAM.',
  },
  {
    id: 'termux-api-battery',
    category: 'Android · Termux & Shizuku',
    title: 'Read Android battery & Wi-Fi state via Termux:API',
    summary: 'Queries local device telemetry cleanly for MacroDroid or Termux scripts.',
    mode: 'Read-Only',
    paramLabel: 'Log path (Termux)',
    paramPlaceholder: '~/draco-device-check.txt',
    defaultParam: '~/draco-device-check.txt',
    buildCommand: (p) =>
      `(termux-battery-status && termux-wifi-connectioninfo) > ${p || '~/draco-device-check.txt'} && cat ${p || '~/draco-device-check.txt'}`,
    buildRollback: (p) => `rm -f ${p || '~/draco-device-check.txt'}`,
    safetyNote: 'Read-only Termux:API check; safe on metered mobile connections.',
  },
  {
    id: 'lan-route-snapshot',
    category: 'LAN & Connectivity',
    title: 'Capture PC IP, gateway, DNS, and ARP table before edits',
    summary: 'Saves full adapter configuration before testing static IP or DNS tweaks.',
    mode: 'Read-Only',
    paramLabel: 'Snapshot file path (PC)',
    paramPlaceholder: 'C:\\DracoLab\\net-snapshot.txt',
    defaultParam: 'C:\\DracoLab\\net-snapshot.txt',
    buildCommand: (p) => {
      const target = p || 'C:\\DracoLab\\net-snapshot.txt';
      return `(ipconfig /all && route print -4 && arp -a) > "${target}"`;
    },
    buildRollback: () => 'Read-only network snapshot; no adapter settings are altered.',
    safetyNote: 'Inspect first before switching between router LAN and Android USB tethering.',
  },
];

export const DEFAULT_TRIAGE_ITEMS: TriageItem[] = [
  {
    id: 'chk-pc-1',
    platform: 'Toshiba Tecra A9 (PC)',
    label: 'Confirm > 15% free space on 320 GB HDD before service/profile edits',
    detail: 'Prevents pagefile stalls on 2 GB RAM Windows 8.1 Enterprise N 32-bit.',
    checked: false,
  },
  {
    id: 'chk-pc-2',
    platform: 'Toshiba Tecra A9 (PC)',
    label: 'Export services-baseline.csv before testing Browsing/Coding/Media profiles',
    detail: 'Guarantees Profile Restoration can revert every service startup type accurately.',
    checked: false,
  },
  {
    id: 'chk-pc-3',
    platform: 'Toshiba Tecra A9 (PC)',
    label: 'Verify antiX 26.1 x64 rescue USB / ISO checksum before offline recovery',
    detail: 'Keeps a clean bootable fallback ready if Windows 8.1 fails to boot.',
    checked: false,
  },
  {
    id: 'chk-and-1',
    platform: 'Mobicel P12 (Android)',
    label: 'Check free space out of 32 GB internal storage before building or pulling repos',
    detail: 'Avoids storage pressure on Android 14 ARM32 during Termux package updates.',
    checked: false,
  },
  {
    id: 'chk-and-2',
    platform: 'Mobicel P12 (Android)',
    label: 'Verify Shizuku authorization and rish -c id without modifying Zsh/p10k',
    detail: 'Confirm Termux authorization inside Shizuku before running privileged scripts.',
    checked: false,
  },
  {
    id: 'chk-and-3',
    platform: 'Mobicel P12 (Android)',
    label: 'Confirm draco-qwen limits (-c 512 -t 2) before starting 127.0.0.1:8080',
    detail: 'Prevents memory exhaustion on 32-bit ARM when running alongside Chrome or MacroDroid.',
    checked: false,
  },
];

export const PROJECT_CASE_STUDIES: ProjectCaseStudy[] = [
  {
    id: 'proj-draco-website',
    title: 'Draco10101 Cyber Lab & Web Hub',
    category: 'Web & Lab',
    platformLabel: 'Static Web · widahitdigital.ing.ng',
    environment: 'GitHub Pages · Offline Documentation',
    summary:
      'Public-facing cyber-and-dragon technical lab showcasing lightweight tools, documentation guides, and project workflows without exposing personal identity.',
    image: '/src/assets/images/draco_cyber_backdrop_1795908196855.jpg',
    imageAlt: 'Dark obsidian and emerald geometric cyber-dragon architectural texture',
    externalUrl: 'https://draco10101.github.io/Draco-Website/',
    problem:
      'Heavy portfolio templates waste bandwidth on slow connections and rarely include practical offline utilities or clear documentation for local project folders.',
    approach:
      'Built a dark emerald-and-obsidian interface pairing the DRACO10101 emblem with integrated diagnostics, project docs, and downloadable single-file HTML tools.',
    safeguards: [
      'Uses DRACO10101 brand logo instead of personal photography',
      'Keeps public pages free of personal names or geographic location',
      'Zero heavy framework runtime required for exported offline tools',
    ],
    outcome:
      'Live at draco10101.github.io/Draco-Website/ and widahitdigital.ing.ng with repository backups in Draco10101-CyberLab.',
    tools: ['HTML / CSS / JS', 'GitHub Pages', 'Offline Export', 'Markdown Docs'],
  },
  {
    id: 'proj-tecra-win81',
    title: 'Tecra A9 Windows 8.1 Profile & Recovery Toolkit',
    category: 'Windows & Hardware',
    platformLabel: 'Toshiba Tecra A9 · 2 GB RAM · Win 8.1 32-bit',
    environment: 'Core2 Duo T7500 · 320 GB HDD',
    summary:
      'Reversible Windows 8.1 toolkit featuring startup management, disk/USB diagnostics, network checks, and switchable profiles (Browsing, Coding, TikTok, YouTube, Normal).',
    image: '/src/assets/images/project_windows_triage_1795902504071.jpg',
    imageAlt: 'Older matte-black laptop next to precision screwdriver kit and USB recovery drive',
    problem:
      'On 2 GB RAM and a 320 GB mechanical HDD, running full background Windows services alongside modern Chrome or Firefox tabs causes severe lag and swapping.',
    approach:
      'Created inspect-first PowerShell scripts that export a baseline CSV before pausing non-essential services for specific profiles, paired with a one-step Profile Restoration routine.',
    safeguards: [
      'Exports services-baseline.csv before any service startup edit',
      'Profile Restoration reverts every modified service back to Normal',
      'antiX 26.1 x64 ISO maintained on rescue media as independent fallback',
    ],
    outcome:
      'Predictable day-to-day responsiveness on legacy 32-bit Windows hardware without permanent OS modifications.',
    tools: ['PowerShell', 'Robocopy', 'Windows 8.1 N 32-bit', 'antiX 26.1 Rescue'],
  },
  {
    id: 'proj-mobicel-termux',
    title: 'Mobicel P12 Termux, Shizuku & draco-qwen Stack',
    category: 'Termux & Android',
    platformLabel: 'Mobicel P12 · Android 14 ARM32',
    environment: '32 GB Storage · Termux + Shizuku + MacroDroid',
    summary:
      'Shell-first Android environment combining rish Shizuku access, Termux:API, MacroDroid workflows, and a tuned Qwen2.5-0.5B-Instruct llama.cpp endpoint.',
    image: '/src/assets/images/project_android_field_1795902503459.jpg',
    imageAlt: 'Android smartphone beside USB-C OTG adapter and field notebook',
    problem:
      '32-bit ARM Android phones with 32 GB storage quickly hit memory or disk limits when running unoptimized local tools or large language models.',
    approach:
      'Tuned ~/llama.cpp specifically for Qwen2.5-0.5B-Instruct Q4_K_M on 127.0.0.1:8080 (-c 512, -t 2) under the draco-qwen alias, alongside ~/Git/Shizuku-API inspection scripts.',
    safeguards: [
      'Preserves existing Zsh and Powerlevel10k dotfiles untouched',
      'Strict 512-token context and 2-thread cap protects system memory',
      'Read-only rish -c id verification before any privileged shell action',
    ],
    outcome:
      'Reliable pocket Unix-style workstation for offline scripting, diagnostics, and local automation.',
    tools: ['Termux', 'Shizuku (rish)', 'llama.cpp', 'MacroDroid & Termux:API'],
  },
  {
    id: 'proj-bianca-marketing',
    title: 'Bianca Design & Marketing Website',
    category: 'Web & Lab',
    platformLabel: 'Web Design · Navy & Gold Theme',
    environment: 'Responsive Static Site · @bianca_ads_and_marketing',
    summary:
      'Dedicated brand web presence crafted in a navy-and-gold palette aligned with the Bianca Design & Marketing Instagram identity.',
    image: '/src/assets/images/project_network_lab_1795902504834.jpg',
    imageAlt: 'Tidy hardware switch and diagnostic equipment on technical workbench',
    problem:
      'Small creative and marketing services need a clear, fast-loading landing experience that translates social presence into direct inquiries without bloated builders.',
    approach:
      'Designed clean typographic layouts in navy and gold with clear service blocks, crisp mobile spacing, and lightweight static markup.',
    safeguards: [
      'Minimal asset footprint for fast loading on mobile data connections',
      'Consistent visual alignment with @bianca_ads_and_marketing',
      'Clean semantic HTML/CSS structure for straightforward maintenance',
    ],
    outcome:
      'Demonstrates range across both dark technical labs and classic navy-and-gold commercial design.',
    tools: ['HTML & CSS', 'Responsive Design', 'Brand Styling', 'Static Hosting'],
  },
];

export const COMPETENCY_CHAPTERS: CompetencyChapter[] = [
  {
    index: '01.',
    title: 'Windows Support & Legacy PC Optimization',
    summary:
      'Hands-on troubleshooting, clean OS installs, and reversible service/startup tuning on older 32-bit Windows hardware.',
    items: [
      'Toshiba Tecra A9 (Core2 Duo T7500, 2 GB RAM, Win 8.1 Enterprise N 32-bit)',
      'Task-specific profiles (Browsing, Coding, TikTok, YouTube, Normal) + Profile Restoration',
      'Disk/USB diagnostics, Robocopy backups, and antiX 26.1 x64 rescue workflows',
    ],
  },
  {
    index: '02.',
    title: 'Android, Termux & Shizuku Workflows',
    summary:
      'Resource-conscious mobile engineering on 32-bit ARM Android 14 with shell automation and local inference.',
    items: [
      'Mobicel P12 (Android 14, ARM32, 32 GB storage) with Termux & Termux:API',
      'Shizuku rish shell workflows (~/Git/Shizuku-API) and MacroDroid triggers',
      'Local llama.cpp serving Qwen2.5-0.5B-Instruct Q4_K_M at 127.0.0.1:8080 (draco-qwen)',
    ],
  },
  {
    index: '03.',
    title: 'Web Development & Offline-First Tooling',
    summary:
      'Building fast, low-bandwidth websites and zero-dependency browser utilities that work offline.',
    items: [
      'HTML, CSS, vanilla JavaScript, and LocalStorage persistence',
      'DRACO10101 Cyber Lab (GitHub Pages + widahitdigital.ing.ng)',
      'Bianca Design & Marketing navy-and-gold site (@bianca_ads_and_marketing)',
    ],
  },
  {
    index: '04.',
    title: 'Practical Operations & Reversible Habits',
    summary:
      'Methodical workflow across ENGINEER, RESEARCH, BUILDER, and ADMIN working modes.',
    items: [
      'Inspect first, preserve existing dotfiles (Zsh/Powerlevel10k), and back up before edits',
      'Clear troubleshooting documentation and structured daily operational checklists',
      'Dependable practical support across IT, web maintenance, and hands-on operations',
    ],
  },
];
