import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Laptop, Smartphone } from 'lucide-react';
import {
  COMPETENCY_CHAPTERS,
  DRACO_LOGO_IMAGE,
  PUBLIC_LINKS,
} from '../data/portfolioData';
import { ResilientImage } from './ResilientImage';

interface ExperienceSectionProps {
  onOpenContact: () => void;
}

export const PLAIN_TEXT_BRIEF = `DRACO10101 · DRACO10101 CYBER LAB
Published Site: https://draco10101.github.io/Draco-Website/
Domain: https://widahitdigital.ing.ng
Repository: https://github.com/juanclauded1998100210/Draco10101-CyberLab

TECHNICAL ENVIRONMENT & WORKFLOW
- PC: Toshiba Tecra A9 (Core2 Duo T7500, 2 GB RAM, 320 GB HDD, Windows 8.1 Enterprise N 32-bit) + antiX 26.1 x64 rescue media
- Mobile: Mobicel P12 (Android 14, 32-bit ARM, 32 GB storage) running Termux, Shizuku (rish), MacroDroid, Termux:API, and local llama.cpp (draco-qwen)
- Working Modes: ENGINEER, RESEARCH, BUILDER, ADMIN
- Standard: Inspect first, preserve existing files/dotfiles (Zsh/Powerlevel10k), back up before edits, verify outcomes

PRACTICAL EXPERIENCE & CAPABILITIES
- Windows troubleshooting, installation, reversible service/startup tuning, and profile switching
- PC hardware repair, upgrades, and disk/USB diagnostics
- Android troubleshooting, OTG file relays, and non-destructive shell automation
- Website creation & maintenance (Draco10101 Cyber Lab, Bianca Design & Marketing)
- Remote support, structured documentation, and hands-on operations
`;

export function ExperienceSection({ onOpenContact }: ExperienceSectionProps) {
  const [copiedBrief, setCopiedBrief] = useState(false);

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(PLAIN_TEXT_BRIEF);
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 1800);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const handleDownloadBrief = () => {
    const blob = new Blob([PLAIN_TEXT_BRIEF], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DRACO10101-Cyber-Lab-Brief.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="experience" className="py-6 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl overflow-hidden border border-emerald-500/40 bg-[#0B0F0D] shrink-0">
              <ResilientImage
                src={DRACO_LOGO_IMAGE}
                alt="DRACO10101 green dragon emblem"
                fallbackTitle="DRACO10101"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-400 tracking-wide">
                DRACO10101 · Draco10101 Cyber Lab
              </p>
              <h2 className="text-xl font-bold text-[#EEF4F0] tracking-tight">
                Hardware Discipline & Capabilities
              </h2>
            </div>
          </div>

          <p className="text-sm text-[#9FB0A6] leading-relaxed">
            Built around real hardware constraints: every tool and website prioritizes low RAM footprint, offline usability, and reversible system changes. Public materials use the DRACO10101 emblem without personal name or location exposure.
          </p>

          <div className="pt-3 space-y-3 border-t border-[#233029] text-sm text-[#D1DCD5]">
            <div className="flex items-start gap-3">
              <Laptop className="w-4 h-4 text-emerald-400 shrink-0 mt-1" aria-hidden="true" />
              <div>
                <span className="font-semibold text-[#EEF4F0]">Toshiba Tecra A9 (PC):</span>{' '}
                Core2 Duo T7500 · 2 GB RAM · 320 GB HDD · Windows 8.1 Enterprise N 32-bit · Chrome / Firefox · antiX 26.1 x64 rescue.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-1" aria-hidden="true" />
              <div>
                <span className="font-semibold text-[#EEF4F0]">Mobicel P12 (Android 14):</span>{' '}
                32-bit ARM · 32 GB storage · Termux + Shizuku (<code className="font-mono text-xs text-emerald-300">rish</code>) + MacroDroid + <code className="font-mono text-xs text-emerald-300">draco-qwen</code>.
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#233029] flex flex-wrap gap-3 text-xs">
            <a
              href={PUBLIC_LINKS.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-400 hover:underline"
            >
              <span>Draco-Website</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href={PUBLIC_LINKS.github}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-400 hover:underline"
            >
              <span>Draco10101-CyberLab Repo</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {COMPETENCY_CHAPTERS.map((chapter) => (
            <div
              key={chapter.index}
              className="bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-3"
            >
              <div className="text-xs font-mono font-semibold text-emerald-400 tabular-nums">
                {chapter.index}
              </div>
              <h3 className="text-base font-bold text-[#EEF4F0]">
                {chapter.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#9FB0A6] leading-relaxed">
                {chapter.summary}
              </p>
              <ul className="space-y-1.5 pt-2 border-t border-[#233029] text-xs text-[#D1DCD5]">
                {chapter.items.map((item) => (
                  <li key={item} className="leading-relaxed">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div
        id="contact"
        className="bg-[#121815] border border-emerald-500/30 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-emerald-400">
            DRACO10101 · Public Lab Summary
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-[#EEF4F0] tracking-tight text-balance">
            Practical IT support, hardware repair, web maintenance, and remote troubleshooting
          </h3>
          <p className="text-sm text-[#9FB0A6] leading-relaxed">
            Export an anonymized Markdown brief or inspect published repositories and live web links without exposing personal contact details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenContact}
            className="px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Lab Links & Brief
          </button>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedBrief ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>Brief Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy Summary</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadBrief}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>Download .md</span>
          </button>
        </div>
      </div>
    </section>
  );
}
