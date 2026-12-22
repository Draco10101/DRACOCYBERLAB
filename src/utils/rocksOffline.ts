import type {
  DiagnosticsInput,
  DiagnosticsSummary,
  PageCopyDraft,
  QuoteInput,
  QuoteLineItem,
  RocksPageKey,
  RocksPriority,
  RocksTask,
  TriageRecommendation,
  TriageResult,
} from '../types/rocks';

const PHASE_WEIGHT: Record<RocksTask['phase'], number> = {
  'Planning & Content': 1,
  'Infrastructure & Domain': 2,
  'Design & Development': 3,
  'Security & QA': 4,
  Launch: 5,
};

function nowStamp(): string {
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

export function buildOfflineTriage(
  tasks: RocksTask[],
  focusNote: string,
  notice?: string
): TriageResult {
  const active = tasks.filter((t) => t.status !== 'Done');
  const pool = active.length > 0 ? active : tasks;

  const sorted = [...pool].sort((a, b) => {
    const blockedBias = (b.status === 'Blocked' ? 1 : 0) - (a.status === 'Blocked' ? 1 : 0);
    if (blockedBias !== 0) return blockedBias;
    return PHASE_WEIGHT[a.phase] - PHASE_WEIGHT[b.phase];
  });

  const recommendedOrder: TriageRecommendation[] = sorted.map((task, idx) => {
    const titleLower = task.title.toLowerCase();
    const isCritical =
      task.phase === 'Infrastructure & Domain' ||
      titleLower.includes('ssl') ||
      titleLower.includes('security');
    const isQuickWin =
      task.phase === 'Planning & Content' ||
      titleLower.includes('sitemap') ||
      titleLower.includes('announce');

    const priority: RocksPriority = isCritical
      ? 'Critical'
      : task.status === 'Blocked' || task.phase === 'Planning & Content' || titleLower.includes('test')
      ? 'High'
      : task.phase === 'Launch'
      ? 'Medium'
      : 'Medium';

    let effortEstimate = task.effortEstimate || '3h';
    if (!task.effortEstimate) {
      if (titleLower.includes('home page')) effortEstimate = '6h';
      else if (titleLower.includes('services') || titleLower.includes('copy')) effortEstimate = '4h';
      else if (titleLower.includes('sitemap') || titleLower.includes('hosting') || titleLower.includes('launch'))
        effortEstimate = '2h';
      else effortEstimate = '3h';
    }

    let blockerNote = 'Ready to execute once preceding phase inputs are confirmed.';
    if (task.phase === 'Design & Development') {
      blockerNote = 'Depends on finalized sitemap and core copy.';
    } else if (task.phase === 'Security & QA') {
      blockerNote = 'Requires live staging or hosting environment with domain attached.';
    } else if (task.phase === 'Launch') {
      blockerNote = 'Wait until SSL, backups, and mobile QA checks are signed off.';
    } else if (task.phase === 'Infrastructure & Domain') {
      blockerNote = 'Confirm domain ownership and DNS access before provisioning.';
    }

    const nextAction =
      task.status === 'Blocked'
        ? `Unblock prerequisite first: ${task.description || task.title}`
        : `Start "${task.title}" (${effortEstimate}) and mark In Progress.`;

    return {
      taskId: task.id,
      rank: idx + 1,
      priority,
      effortEstimate,
      quickWin: isQuickWin,
      blockerNote,
      nextAction,
    };
  });

  const doneCount = tasks.filter((t) => t.status === 'Done').length;
  const focusSuffix = focusNote.trim() ? ` Focus noted: "${focusNote.trim()}".` : '';

  return {
    summary: `Deterministic sequence across ${sorted.length} active task(s) (${doneCount}/${tasks.length} complete). Prioritises planning, domain/hosting setup, responsive build, SSL/backups QA, and launch.${focusSuffix}`,
    recommendedOrder,
    criticalPath: [
      'Finalise 5-page sitemap and draft core copy',
      'Secure rockscomputers domain and hosting DNS',
      'Build responsive Home, Services, About, and Contact flow',
      'Enable HTTPS/SSL, backups, and mobile cross-browser QA',
      'Publish site and share launch announcement',
    ],
    source: 'fallback',
    notice,
    generatedAt: nowStamp(),
  };
}

export function buildOfflineDiagnostics(input: DiagnosticsInput): DiagnosticsSummary {
  const combined = `${input.symptoms} ${input.observations}`.toLowerCase();

  const isStorage =
    combined.includes('disk') ||
    combined.includes('ssd') ||
    combined.includes('hdd') ||
    combined.includes('smart') ||
    combined.includes('drive') ||
    combined.includes('boot');
  const isNetwork =
    combined.includes('wifi') ||
    combined.includes('dns') ||
    combined.includes('network') ||
    combined.includes('internet') ||
    combined.includes('slow ping');
  const isSecurity =
    combined.includes('malware') ||
    combined.includes('virus') ||
    combined.includes('phish') ||
    combined.includes('ransom') ||
    combined.includes('suspicious') ||
    combined.includes('popup');
  const isThermal =
    combined.includes('hot') ||
    combined.includes('overheat') ||
    combined.includes('fan') ||
    combined.includes('shutdown') ||
    combined.includes('battery');

  let severity: RocksPriority = 'Medium';
  let rootCauseSummary =
    'Likely software configuration drift, startup bloat, or pending operating system updates affecting responsiveness.';
  let estimatedTurnaround = '1 business day';
  let hardeningRecommendation =
    'Enable automatic updates, confirm a working backup schedule, and remove unused startup items.';

  const repairSteps = [
    'Back up critical user files to an external or isolated destination before making system changes.',
    'Check OS event logs and hardware health indicators to isolate the failing subsystem.',
    'Apply verified fixes, install pending security patches, and test reboot stability.',
    'Document before/after observations for the client handover note.',
  ];

  if (isSecurity) {
    severity = 'Critical';
    rootCauseSummary =
      'Indicators point to potential unwanted software, credential exposure, or browser hijacking requiring immediate containment.';
    estimatedTurnaround = '1–2 business days';
    hardeningRecommendation =
      'Turn on MFA across email and key accounts, apply browser ad/script hygiene, and schedule offline backups.';
    repairSteps.unshift(
      'Disconnect from shared networks if active suspicious traffic is observed and run a full offline malware scan.'
    );
  } else if (isStorage) {
    severity = 'High';
    rootCauseSummary =
      'Symptoms suggest storage degradation, filesystem corruption, or a failing boot drive sector.';
    estimatedTurnaround = '1–2 business days';
    hardeningRecommendation =
      'Move to an SSD if still on spinning media and keep a second copy of key folders off-device.';
    repairSteps.splice(
      1,
      0,
      'Run read-only SMART diagnostics and check free disk headroom before running filesystem repair.'
    );
  } else if (isThermal) {
    severity = 'High';
    rootCauseSummary =
      'Likely cooling obstruction, degraded thermal paste, or aging power/battery regulation causing throttling or shutdowns.';
    estimatedTurnaround = 'Same day to 1 business day';
    hardeningRecommendation =
      'Schedule annual dust cleaning and monitor idle/load temperatures after servicing.';
  } else if (isNetwork) {
    severity = 'Medium';
    rootCauseSummary =
      'Symptoms indicate DNS mismatch, driver instability, or weak wireless signal/router contention.';
    estimatedTurnaround = '2–4 hours';
    hardeningRecommendation =
      'Update router firmware, enforce WPA2/WPA3 security, and document working DNS settings.';
  }

  return {
    rootCauseSummary,
    severity,
    estimatedTurnaround,
    repairSteps: repairSteps.slice(0, 5),
    clientExplanation: `We inspected ${input.deviceLabel || 'your device'}${
      input.os ? ` (${input.os})` : ''
    } based on the reported symptoms. ${rootCauseSummary} We will protect your data first, confirm stability after the repair, and walk you through preventive next steps.`,
    hardeningRecommendation,
  };
}

export function buildOfflineQuote(input: QuoteInput): {
  headline: string;
  turnaround: string;
  lineItems: QuoteLineItem[];
  assumptions: string[];
  exclusions: string[];
  clientMessage: string;
} {
  const isUsd = input.currency === 'USD';
  const baseRate = isUsd ? 45 : 480;
  const urgencyMultiplier =
    input.urgency === 'Urgent' ? 1.35 : input.urgency === 'Priority' ? 1.15 : 1;
  const hourly = Math.round(baseRate * urgencyMultiplier);
  const hours = Math.max(0.5, Number.isFinite(input.laborHours) ? input.laborHours : 4);

  const lineItems: QuoteLineItem[] = [
    {
      id: `li-labor-${Date.now()}`,
      label: `${input.serviceType || 'Technical Service'} — labor & delivery`,
      quantity: hours,
      unitPrice: hourly,
    },
    {
      id: `li-qa-${Date.now()}`,
      label: 'Baseline verification, security checks & handover notes',
      quantity: 1,
      unitPrice: isUsd ? 35 : 350,
    },
  ];

  if (input.partsNotes.trim()) {
    lineItems.push({
      id: `li-parts-${Date.now()}`,
      label: `Parts / hosting allowance (${input.partsNotes.trim().slice(0, 48)})`,
      quantity: 1,
      unitPrice: isUsd ? 60 : 650,
    });
  }

  if (input.warrantyIncluded) {
    lineItems.push({
      id: `li-warranty-${Date.now()}`,
      label: '30-day post-delivery check-in & minor adjustment cover',
      quantity: 1,
      unitPrice: isUsd ? 25 : 250,
    });
  }

  const turnaround =
    input.urgency === 'Urgent'
      ? '24–48 hours'
      : input.urgency === 'Priority'
      ? '2–3 business days'
      : '4–7 business days';

  const total = lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  return {
    headline: `${input.serviceType || 'Service'} Quote for ${input.clientName || 'Client'}`,
    turnaround,
    lineItems,
    assumptions: [
      'Client provides timely access, brand copy, or device drop-off as agreed.',
      'Pricing reflects the scoped requirements listed in this draft.',
      'Any third-party domain, hosting, or replacement parts are confirmed before purchase.',
    ],
    exclusions: [
      'Out-of-scope redesigns or additional pages beyond the agreed brief.',
      'Commercial software license renewals billed directly by third-party vendors.',
    ],
    clientMessage: `Hi ${input.clientName || 'there'}, here is a draft quote from Rocks Computers for ${
      input.serviceType || 'your requested work'
    }. Estimated total is ${input.currency} ${total.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} with an expected turnaround of ${turnaround}. Let us know if you would like to adjust scope or confirm a start date.`,
  };
}

export function buildOfflinePageCopy(
  page: RocksPageKey,
  tone: string,
  audience: string
): Omit<PageCopyDraft, 'page' | 'tone' | 'audience' | 'notes' | 'source' | 'notice' | 'updatedAt'> {
  const templates: Record<
    RocksPageKey,
    {
      headline: string;
      subheadline: string;
      sections: Array<{ heading: string; body: string }>;
      primaryCta: string;
      metaDescription: string;
    }
  > = {
    Home: {
      headline: 'Practical Websites, Reliable PC Support & Everyday Security',
      subheadline:
        'Rocks Computers builds clean, mobile-friendly websites and keeps client machines fast, backed up, and hardened without unnecessary bloat.',
      sections: [
        {
          heading: 'Web Design That Works Everywhere',
          body: 'Responsive sites built for quick loading on both desktop and budget mobile connections, with clear messaging and reliable contact forms.',
        },
        {
          heading: 'Hardware & System Diagnostics',
          body: 'Honest troubleshooting, tune-ups, upgrades, and data-first recovery planning for homes and small offices.',
        },
        {
          heading: 'Defensive Security Baseline',
          body: 'HTTPS/SSL configuration, regular backup habits, and DRACO10101 lab checklists baked into every delivery.',
        },
      ],
      primaryCta: 'Request a Quote',
      metaDescription:
        'Rocks Computers offers responsive web design, practical PC diagnostics, and defensive cybersecurity support for small businesses.',
    },
    Services: {
      headline: 'Services Built for Clarity and Longevity',
      subheadline:
        'Clear scopes, honest turnaround estimates, and documented handovers across web, desktop, and security work.',
      sections: [
        {
          heading: 'Website Design & Launch',
          body: 'Sitemap planning, copy drafting, responsive layouts, domain & DNS setup, contact form email routing, and launch QA.',
        },
        {
          heading: 'PC Repair & Optimization',
          body: 'Diagnostics, cleanup of startup overhead, storage upgrades, thermal servicing, and structured backup verification.',
        },
        {
          heading: 'Security Hardening & Checks',
          body: 'SSL/TLS setup, least-privilege account checks, update hygiene, and practical hardening checklists for websites and workstations.',
        },
      ],
      primaryCta: 'Get Service Pricing',
      metaDescription:
        'Explore Rocks Computers services: responsive website builds, PC diagnostics and upgrades, and practical cybersecurity hardening.',
    },
    About: {
      headline: 'Built on Lean Engineering and Straight Answers',
      subheadline:
        'Rocks Computers focuses on dependable setups that respect your hardware, your budget, and your time.',
      sections: [
        {
          heading: 'How We Work',
          body: 'We verify before changing anything, keep backups front and center, and document every key setting so you stay in control.',
        },
        {
          heading: 'Constraint-Friendly Craft',
          body: 'Whether maintaining a lightweight office laptop or launching a new business website, we favor fast, maintainable tools over heavy bloat.',
        },
        {
          heading: 'Backed by the DRACO10101 Lab',
          body: 'Every workflow draws on repeatable troubleshooting scripts, QA checks, and defensive security routines tested in our own lab.',
        },
      ],
      primaryCta: 'Talk With Us',
      metaDescription:
        'Learn how Rocks Computers approaches practical web design, reliable PC support, and security-first maintenance.',
    },
    Contact: {
      headline: 'Start a Project or Book a Diagnostic',
      subheadline:
        'Send a brief summary of what you need and we will reply with a clear next step and realistic timeline.',
      sections: [
        {
          heading: 'What to Include',
          body: 'Share your device model or website goals, preferred turnaround, and the best email address or phone number for a reply.',
        },
        {
          heading: 'Response Expectations',
          body: 'Inquiries are reviewed promptly during business hours with clear written estimates before any chargeable work begins.',
        },
        {
          heading: 'Direct Quote Requests',
          body: 'Need pricing for a multi-page website or office machine checkup? Mention your budget range so we can tailor practical options.',
        },
      ],
      primaryCta: 'Send Message',
      metaDescription:
        'Contact Rocks Computers to request a website quote, schedule PC diagnostics, or discuss security hardening.',
    },
    'Security/DRACO10101': {
      headline: 'Security Hygiene & DRACO10101 Standards',
      subheadline:
        'A transparent look at the defensive baseline we apply to websites, client workstations, and operational backups.',
      sections: [
        {
          heading: 'Transport & Access Basics',
          body: 'HTTPS/SSL enforcement, minimal admin privileges, and sensible account protection to lower everyday risk.',
        },
        {
          heading: 'Backups & Recoverability',
          body: 'Repeatable backup schedules and reversible configuration steps so mistakes or hardware faults never become disasters.',
        },
        {
          heading: 'Routine Verification',
          body: 'Cross-browser QA, broken-link sweeps, speed checks, and repeatable DRACO10101 checklists before every launch.',
        },
      ],
      primaryCta: 'Review Security Checklist',
      metaDescription:
        'Discover the defensive security baseline, SSL/backup hygiene, and DRACO10101 lab standards behind Rocks Computers.',
    },
  };

  const base = templates[page];
  return {
    ...base,
    subheadline:
      audience.trim() || tone.trim()
        ? `${base.subheadline}`
        : base.subheadline,
  };
}
