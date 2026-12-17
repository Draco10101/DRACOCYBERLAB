export interface DracoRepoSpec {
  id: string;
  name: string;
  owner: string;
  status: string;
  summary: string;
  repoUrl: string;
  cloneCommand: string;
}

export interface SubprojectIndexEntry {
  number: string;
  title: string;
  status: string;
  note: string;
  visibility: 'Public' | 'Restricted';
}

export interface MacroDroidTemplate {
  id: string;
  name: string;
  category: 'Security & Anti-Theft' | 'Remote & Network' | 'Device Utility' | 'Messaging';
  templateId: string;
  templateUrl: string;
  summary: string;
  features: string[];
}

export interface ChromeMv3File {
  filename: string;
  purpose: string;
  code: string;
}

export interface ConsoleSnippetSpec {
  id: string;
  platform: 'Windows Console' | 'Termux / Python' | 'Git & Recovery';
  title: string;
  summary: string;
  code: string;
}

export const DRACO_REPOSITORIES: DracoRepoSpec[] = [
  {
    id: 'repo-cyberlab-app',
    name: 'Draco-Cyber-Lab-App',
    owner: 'juanclauded1998100210',
    status: 'Active',
    summary:
      'Core Draco Cyber Lab application repository for hands-on diagnostics, offline dashboard builds, and reversible utility deployment.',
    repoUrl: 'https://github.com/juanclauded1998100210/Draco-Cyber-Lab-App',
    cloneCommand:
      'git clone https://github.com/juanclauded1998100210/Draco-Cyber-Lab-App.git',
  },
  {
    id: 'repo-dracos-version',
    name: 'Github-Dracos-Version',
    owner: 'juanclauded1998100210',
    status: 'Active',
    summary:
      'Versioned Dracos release & environment configuration tracker for baseline snapshots and incremental lab builds.',
    repoUrl: 'https://github.com/juanclauded1998100210/Github-Dracos-Version',
    cloneCommand:
      'git clone https://github.com/juanclauded1998100210/Github-Dracos-Version.git',
  },
  {
    id: 'repo-cyberlab-docs',
    name: 'Draco10101-CyberLab',
    owner: 'juanclauded1998100210',
    status: 'Active',
    summary:
      'Public documentation, reversible scripts, and backup archive supporting Windows 8.1 and Termux workflows.',
    repoUrl: 'https://github.com/juanclauded1998100210/Draco10101-CyberLab',
    cloneCommand:
      'git clone https://github.com/juanclauded1998100210/Draco10101-CyberLab.git',
  },
  {
    id: 'repo-website',
    name: 'Draco-Website',
    owner: 'draco10101',
    status: 'Published',
    summary:
      'Static portfolio website hosted on GitHub Pages and routed via widahitdigital.ing.ng.',
    repoUrl: 'https://draco10101.github.io/Draco-Website/',
    cloneCommand: 'git clone https://github.com/draco10101/Draco-Website.git',
  },
];

export const SUBPROJECT_INDEX: SubprojectIndexEntry[] = [
  {
    number: '01',
    title: 'DRACO1010 Cyber Lab',
    status: 'In Progress',
    note: 'Active umbrella workspace for scripts, notes, and offline utilities.',
    visibility: 'Public',
  },
  {
    number: '02',
    title: 'Termux AI & Codex',
    status: 'Active',
    note: 'Local Qwen2.5-0.5B inference test recorded on Mobicel P12 ARM32; sandbox & client integration active.',
    visibility: 'Public',
  },
  {
    number: '03',
    title: 'Shizuku API',
    status: 'In Progress',
    note: 'Non-root rish shell verification working; Android SDK build environment optional.',
    visibility: 'Public',
  },
  {
    number: '04',
    title: 'Android Automation & MacroDroid',
    status: 'Scoped',
    note: 'Automation catalog integrated locally; verify individual macro triggers before import.',
    visibility: 'Public',
  },
  {
    number: '05',
    title: 'DRACO1010 Portfolio Website',
    status: 'Active',
    note: 'Static source and offline backup preserved; published mirror live.',
    visibility: 'Public',
  },
  {
    number: '06',
    title: 'Bianca Design & Marketing',
    status: 'Paused',
    note: 'Navy-and-gold responsive web layouts archived for canonical consolidation.',
    visibility: 'Public',
  },
  {
    number: '07',
    title: 'Toshiba Tecra A9 & PXE',
    status: 'Active',
    note: 'Windows 8.1 N 32-bit service profiles, recovery baseline, and antiX 26.1 x64 rescue fallback.',
    visibility: 'Public',
  },
  {
    number: '08',
    title: 'Public Capability Briefs',
    status: 'Archived',
    note: 'Public technical summaries maintain zero-PII policy (no personal name or location).',
    visibility: 'Public',
  },
  {
    number: '09',
    title: 'Private Account Blueprint',
    status: 'Restricted',
    note: 'Excluded from public view and local archive export by privacy policy.',
    visibility: 'Restricted',
  },
  {
    number: '10',
    title: 'Mobile Performance Benchmarks',
    status: 'Reference',
    note: 'Frame-rate and storage headroom tuning notes for 32 GB ARM devices.',
    visibility: 'Public',
  },
  {
    number: '11',
    title: 'DRACO1010 Brand Assets',
    status: 'Active',
    note: 'Emerald & obsidian dragon emblem and circuit backdrop curated for offline and web views.',
    visibility: 'Public',
  },
  {
    number: '12',
    title: 'Android Device & Ruijie Network',
    status: 'Recorded',
    note: 'Troubleshooting history, DNS snapshots, and CIDR subnet tooling integrated.',
    visibility: 'Public',
  },
  {
    number: '13',
    title: 'Personal Identity Records',
    status: 'Restricted',
    note: 'Explicitly restricted and omitted from application code and exports.',
    visibility: 'Restricted',
  },
  {
    number: '14',
    title: 'Recurring Research Digest',
    status: 'Active',
    note: 'Structured research notes workflow inside Local Notes and Evidence Terminal.',
    visibility: 'Public',
  },
  {
    number: '15',
    title: 'DRACO10101 Multi-Agent Cyber Defence (Core v1.0)',
    status: 'Active',
    note: 'Offline-first 12-node defensive pipeline, SQLite audit chain, HTTP security headers, WebView hardening, and draco-guard.',
    visibility: 'Public',
  },
];

export const MACRODROID_TEMPLATES: MacroDroidTemplate[] = [
  {
    id: 'md-wake-pc',
    name: 'Wake PC (Wake-on-LAN)',
    category: 'Remote & Network',
    templateId: '27708',
    templateUrl: 'https://templates.macrodroid.com/view/27708',
    summary:
      'Power on your Toshiba Tecra A9 or LAN desktop over Wi-Fi using a customizable Magic Packet.',
    features: [
      'Automatic or manual WoL packet dispatch',
      'Subnet broadcast auto-detection',
      'Triggerable from home-screen widget or chained macros',
    ],
  },
  {
    id: 'md-remote-fm',
    name: 'Remote Filemanager',
    category: 'Remote & Network',
    templateId: '29850',
    templateUrl: 'https://templates.macrodroid.com/view/29850',
    summary:
      'Local browser-based Android directory browser and file transfer utility over Wi-Fi or hotspot without cloud relay.',
    features: [
      'Browse, copy, move, and manage directories locally',
      'Displays file sizes and timestamps over LAN',
      'Requirements: Android device, MacroDroid, and same Wi-Fi or hotspot network (no cloud relay)',
    ],
  },
  {
    id: 'md-antiscam',
    name: 'Anti-Scam Protector',
    category: 'Security & Anti-Theft',
    templateId: '25801',
    templateUrl: 'https://templates.macrodroid.com/view/25801',
    summary:
      'Defends against phone call social engineering that tries to read live OTP confirmation codes.',
    features: [
      'Hides incoming OTP notification previews while on an active call',
      'Displays high-priority fraud warning dialogs',
      'Supports automated alert SMS to a trusted contact',
    ],
  },
  {
    id: 'md-intrudercam',
    name: 'IntruderCam',
    category: 'Security & Anti-Theft',
    templateId: '27640',
    templateUrl: 'https://templates.macrodroid.com/view/27640',
    summary:
      'Logs unauthorized unlock attempts with local photo capture and violation timestamp notifications.',
    features: [
      'Triggers after configurable failed unlock threshold',
      'Saves local GPS / HTML timestamp log',
      'Shows violation summary upon next legitimate unlock',
    ],
  },
  {
    id: 'md-telegram-bot',
    name: 'Simple Telegram Bot',
    category: 'Messaging',
    templateId: '25355',
    templateUrl: 'https://templates.macrodroid.com/view/25355',
    summary:
      'Authorized Android remote utility commands via private Telegram bot ID allowlist.',
    features: [
      'Restricted strictly to authorized Telegram user ID',
      'Device battery, sound alert, and note capture hooks',
      'Notification forwarding with toggleable filters',
    ],
  },
  {
    id: 'md-telegram-sec',
    name: 'Telegram Secretary',
    category: 'Messaging',
    templateId: '32229',
    templateUrl: 'https://templates.macrodroid.com/view/32229',
    summary:
      'Configurable automated replies for selected chats with manual-reply priority override.',
    features: [
      'Configurable response delay before reply triggers',
      'Cancels auto-reply immediately if you type manually',
      'Zero local conversation history retention',
    ],
  },
  {
    id: 'md-shake-flash',
    name: 'Shake Flashlight',
    category: 'Device Utility',
    templateId: '134',
    templateUrl: 'https://templates.macrodroid.com/view/134',
    summary:
      'Toggles flashlight cleanly when shaking the handset in low light with pocket protection.',
    features: [
      'Checks proximity sensor is clear before firing',
      'Activates only below 50 lux when lock screen is lit',
      'Adjustable shake sensitivity threshold',
    ],
  },
  {
    id: 'md-fast-vol',
    name: 'Fast Media Vol.',
    category: 'Device Utility',
    templateId: '31466',
    templateUrl: 'https://templates.macrodroid.com/view/31466',
    summary:
      'Mute and restore saved media volume using long hardware volume button presses.',
    features: [
      'Long-press Volume Down mutes and saves prior volume level',
      'Long-press Volume Up restores exact saved level',
      'Lightweight alternative to nested audio menus',
    ],
  },
  {
    id: 'md-shake-contacts',
    name: 'ShakeContacts',
    category: 'Device Utility',
    templateId: '31634',
    templateUrl: 'https://templates.macrodroid.com/view/31634',
    summary:
      'Displays offline vCard or social QR codes quickly on screen via gesture.',
    features: [
      'Works completely offline via local QR assets',
      'Supports vCard, web links, and messaging handles',
      'Configurable gesture trigger',
    ],
  },
  {
    id: 'md-autoskip',
    name: 'AutoSkip YouTube Ads',
    category: 'Device Utility',
    templateId: '27954',
    templateUrl: 'https://templates.macrodroid.com/view/27954',
    summary:
      'Automates skippable video ad dismissal and temporary mute using MacroDroid accessibility helpers.',
    features: [
      'Mutes stream audio during ad countdown',
      'Supports standard videos and Shorts',
      'Uses targeted screen check windows to save battery',
    ],
  },
];

export const CHROME_MV3_FILES: ChromeMv3File[] = [
  {
    filename: 'manifest.json',
    purpose: 'Manifest V3 extension configuration with least-privilege activeTab permission.',
    code: `{
  "manifest_version": 3,
  "name": "Page Interactor Starter",
  "version": "1.0.0",
  "description": "Reads page info and toggles a reversible contrast filter on the active tab.",
  "permissions": ["activeTab"],
  "action": {
    "default_popup": "popup.html",
    "default_title": "Open Page Interactor"
  },
  "content_scripts": [
    {
      "matches": ["http://*/*", "https://*/*"],
      "js": ["content.js"]
    }
  ]
}`,
  },
  {
    filename: 'popup.html',
    purpose: 'Compact dark-surface toolbar popup UI.',
    code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body {
      width: 240px;
      padding: 14px;
      font-family: system-ui, -apple-system, sans-serif;
      background-color: #0b0f0d;
      color: #eef4f0;
      margin: 0;
    }
    h3 { margin: 0 0 8px 0; font-size: 15px; }
    p { font-size: 12px; color: #9fb0a6; word-break: break-word; margin: 0 0 12px 0; }
    button {
      width: 100%;
      padding: 8px;
      border: none;
      border-radius: 6px;
      background-color: #059669;
      color: #ffffff;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <h3>Page Interactor</h3>
  <p id="page-title">Loading page title...</p>
  <button id="toggle-btn" type="button">Toggle Invert Filter</button>
  <script src="popup.js"></script>
</body>
</html>`,
  },
  {
    filename: 'popup.js',
    purpose: 'Queries the active HTTP/HTTPS tab and sends toggle messages to content.js.',
    code: `document.addEventListener("DOMContentLoaded", async () => {
  const titleElement = document.getElementById("page-title");
  const toggleBtn = document.getElementById("toggle-btn");

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab || !tab.url || !tab.url.startsWith("http")) {
    titleElement.textContent = "Cannot run on internal browser pages.";
    toggleBtn.disabled = true;
    return;
  }

  titleElement.textContent = "Title: " + (tab.title || "Untitled");

  toggleBtn.addEventListener("click", () => {
    chrome.tabs.sendMessage(tab.id, { action: "TOGGLE_INVERT" }, (response) => {
      if (chrome.runtime.lastError) {
        titleElement.textContent = "Refresh the webpage and try again.";
        return;
      }
      if (response && response.status) {
        toggleBtn.textContent = response.inverted
          ? "Restore Normal Colors"
          : "Toggle Invert Filter";
      }
    });
  });
});`,
  },
  {
    filename: 'content.js',
    purpose: 'Applies reversible root style filter inside the active webpage.',
    code: `let isInverted = false;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "TOGGLE_INVERT") {
    isInverted = !isInverted;
    document.documentElement.style.filter = isInverted
      ? "invert(1) hue-rotate(180deg)"
      : "";
    sendResponse({ status: "success", inverted: isInverted });
  }
  return true;
});`,
  },
];

export const CLI_AND_CONSOLE_SNIPPETS: ConsoleSnippetSpec[] = [
  {
    id: 'cli-ls-python',
    platform: 'Termux / Python',
    title: 'Cross-Platform Pure-Python ls (-l, -a) Utility (ls_cli.py)',
    summary:
      'Self-contained Python file listing utility parsing permissions, symbolic links, ownership, and timestamps on Termux/Linux and Windows without external packages.',
    code: `import os, sys, stat
from datetime import datetime
try:
    import pwd, grp
except ImportError:
    pwd = grp = None

def get_file_type_and_perms(mode):
    ft = 'd' if stat.S_ISDIR(mode) else ('l' if stat.S_ISLNK(mode) else '-')
    bits = [
        (stat.S_IRUSR, 'r'), (stat.S_IWUSR, 'w'), (stat.S_IXUSR, 'x'),
        (stat.S_IRGRP, 'r'), (stat.S_IWGRP, 'w'), (stat.S_IXGRP, 'x'),
        (stat.S_IROTH, 'r'), (stat.S_IWOTH, 'w'), (stat.S_IXOTH, 'x'),
    ]
    return ft + ''.join(ch if mode & b else '-' for b, ch in bits)

def main():
    args = sys.argv[1:]
    show_all = any(a in ('-a', '-la', '-al') for a in args)
    long_fmt = any(a in ('-l', '-la', '-al') for a in args)
    paths = [a for a in args if not a.startswith('-')] or ['.']
    for path in paths:
        entries = sorted(e for e in os.listdir(path) if show_all or not e.startswith('.'))
        if not long_fmt:
            print('  '.join(entries))
            continue
        for entry in entries:
            st = os.lstat(os.path.join(path, entry))
            owner = pwd.getpwuid(st.st_uid).pw_name if pwd else str(st.st_uid)
            group = grp.getgrgid(st.st_gid).gr_name if grp else str(st.st_gid)
            ts = datetime.fromtimestamp(st.st_mtime).strftime('%b %d %H:%M')
            print(f"{get_file_type_and_perms(st.st_mode)} {st.st_nlink:>3} {owner:<8} {group:<8} {st.st_size:>8} {ts} {entry}")

if __name__ == '__main__':
    main()`,
  },
  {
    id: 'cli-conpty-check',
    platform: 'Windows Console',
    title: 'Windows Console Host & UTF-8 Terminal Codepage Setup',
    summary:
      'Standard Windows Console (conhost / Windows Terminal) commands to enforce UTF-8 output and inspect console process handles cleanly.',
    code: `chcp 65001
powershell -Command "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()"
mode con`,
  },
  {
    id: 'cli-termux-safety',
    platform: 'Git & Recovery',
    title: 'Offline Git Bundle Backup & Sync Verification',
    summary:
      'Creates a portable single-file Git bundle that can be restored offline onto USB media or another workstation without internet access.',
    code: `git status --short
git bundle create ~/DracoBackups/repo-$(date +%F).bundle --all
git bundle verify ~/DracoBackups/repo-$(date +%F).bundle`,
  },
];

export const ROCKS_COMPUTERS_PROFILE = {
  name: 'Rocks Computers',
  shortMark: 'RC',
  established: 'Established 2010 · Kuruman, Northern Cape',
  headline: 'Total Computer Support & IT Solutions',
  summary:
    'Commercial IT partner delivering hardware maintenance, upgrades, structured networking, managed IT support, and commercial hardware supply for government departments, corporate teams, SMEs, and home users.',
  pillars: [
    {
      title: 'Vision',
      body: 'Deliver total computer support and dependable IT infrastructure for SMEs, B2B clients, and local organizations.',
    },
    {
      title: 'Purpose & Values',
      body: 'Built on service workmanship, open communication, long-term customer trust, and reliable hardware warranties.',
    },
    {
      title: 'Segments Served',
      body: 'Government departments, corporate offices, small-to-medium businesses (SMBs), and residential users.',
    },
  ],
  serviceGroups: [
    {
      title: 'Repairs & Maintenance',
      items: [
        'Desktop & laptop repairs (screens, keyboards, power faults, BSOD triage)',
        'Large-volume maintenance and preventative system cleaning',
        'Malware removal and OS installations/upgrades',
      ],
    },
    {
      title: 'Setup & Upgrades',
      items: [
        'New workstation deployment and structured data migration',
        'Wired/wireless network, printer, and backup drive setup',
        'RAM, SSD/HDD, graphics, and processor upgrades',
      ],
    },
    {
      title: 'Managed IT & Infrastructure',
      items: [
        'Network cabling, switches, modems, routers, and POS rollouts',
        'Facility audits, patch & antivirus management, and monthly SLAs',
        'Computer lab provisioning and custom utility software',
      ],
    },
  ],
  brands: [
    'Acer',
    'Seagate',
    'Hitachi',
    'Canon',
    'Sanyo',
    'Samsung',
    'HP',
    'Toshiba',
    'Gigabyte',
    'D-Link',
    'Brother',
    'Epson',
    'Lexmark',
    'Konica Minolta',
    'Buffalo',
  ],
  warrantyNote:
    'Custom-built home, office, and corporate systems assembled with Gigabyte, Intel, Seagate, and Corsair components backed by a 1- to 2-year warranty, plus commercial credit accounts for verified business clients.',
  contact: {
    address: '34 Bear Street, Kuruman, Northern Cape, South Africa',
    phones: '+27 68 043 4952 · +27 63 698 2497 · +27 84 030 6026',
    email: 'rockscomputerslee@gmail.com',
    website: 'www.rockscomputers.co.zw',
  },
};
