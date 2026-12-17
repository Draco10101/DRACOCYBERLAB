import { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';
import { DRACO_LOGO_IMAGE, PUBLIC_LINKS } from '../data/portfolioData';
import { copyTextToClipboard, downloadTextFile } from '../utils/browserHelpers';
import { PLAIN_TEXT_BRIEF } from './ExperienceSection';
import { ResilientImage } from './ResilientImage';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ContactModal({ isOpen, onClose }: ContactModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const copyValue = async (text: string, setFlag: (v: boolean) => void) => {
    if (await copyTextToClipboard(text)) {
      setFlag(true);
      setTimeout(() => setFlag(false), 1800);
    }
  };

  const copySiteUrl = () => void copyValue(PUBLIC_LINKS.website, setCopiedUrl);
  const copyBrief = () => void copyValue(PLAIN_TEXT_BRIEF, setCopiedBrief);
  const downloadBrief = () =>
    downloadTextFile(
      'DRACO10101-Cyber-Lab-Brief.md',
      PLAIN_TEXT_BRIEF,
      'text/markdown;charset=utf-8'
    );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div
        className="bg-[#121815] border border-[#233029] rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-emerald-500/40 bg-[#0B0F0D] shrink-0">
              <ResilientImage
                src={DRACO_LOGO_IMAGE}
                alt="DRACO10101 emblem"
                fallbackTitle="DRACO10101"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-400">
                DRACO10101 · Draco10101 Cyber Lab
              </p>
              <h3
                id="contact-modal-title"
                className="text-xl font-bold text-[#EEF4F0] tracking-tight"
              >
                Public Links & Technical Brief
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close links dialog"
            className="p-2 text-[#9FB0A6] hover:text-[#EEF4F0] rounded-lg border border-[#233029] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-[#D1DCD5]">
          <p className="text-xs text-[#9FB0A6] leading-relaxed">
            Public materials intentionally omit personal names and physical locations. Use the verified lab endpoints below or download the Markdown technical brief.
          </p>

          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#9FB0A6]">Published Portfolio</div>
                <div className="text-xs font-mono text-emerald-300 truncate">
                  {PUBLIC_LINKS.website}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={copySiteUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <a
                  href={PUBLIC_LINKS.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open</span>
                </a>
              </div>
            </div>

            <div className="pt-2 border-t border-[#233029] flex flex-wrap items-center justify-between gap-2 text-xs">
              <a
                href={PUBLIC_LINKS.domain}
                target="_blank"
                rel="noreferrer"
                className="text-[#D1DCD5] hover:text-emerald-400 underline underline-offset-4"
              >
                widahitdigital.ing.ng
              </a>
              <a
                href={PUBLIC_LINKS.github}
                target="_blank"
                rel="noreferrer"
                className="text-[#D1DCD5] hover:text-emerald-400 underline underline-offset-4"
              >
                GitHub: Draco10101-CyberLab
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-[#233029] pt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={copyBrief}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors cursor-pointer"
          >
            {copiedBrief ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Brief Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy Technical Brief</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={downloadBrief}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download .md Brief</span>
          </button>
        </div>
      </div>
    </div>
  );
}
