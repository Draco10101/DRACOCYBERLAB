import { useState } from 'react';
import { Copy, Download, FileCode2, Sparkles } from 'lucide-react';
import { ROCKS_PAGE_BRIEFS, ROCKS_PAGES } from '../../data/rocksDefaults';
import type {
  AssistantConnectionState,
  PageCopyDraft,
  RocksPageKey,
} from '../../types/rocks';
import { requestPageCopy } from '../../utils/rocksClient';
import { copyToClipboard, downloadJsonFile, sourceLabel } from './rocksShared';

interface PageCopyTabProps {
  pages: Record<RocksPageKey, PageCopyDraft>;
  onPagesChange: (next: Record<RocksPageKey, PageCopyDraft>) => void;
  onStatusUpdate: (state: AssistantConnectionState, message?: string) => void;
}

export function PageCopyTab({
  pages,
  onPagesChange,
  onStatusUpdate,
}: PageCopyTabProps) {
  const [selectedPage, setSelectedPage] = useState<RocksPageKey>('Home');
  const [loading, setLoading] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const current = pages[selectedPage];

  const updateCurrent = (patch: Partial<PageCopyDraft>) => {
    onPagesChange({
      ...pages,
      [selectedPage]: {
        ...current,
        ...patch,
      },
    });
  };

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const response = await requestPageCopy({
        page: selectedPage,
        tone: current.tone,
        audience: current.audience,
        notes: current.notes,
      });
      updateCurrent({
        headline: response.data.headline,
        subheadline: response.data.subheadline,
        sections: response.data.sections,
        primaryCta: response.data.primaryCta,
        metaDescription: response.data.metaDescription,
        source: response.source,
        notice: response.notice,
        updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      });
      onStatusUpdate(response.statusState, response.notice);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMarkdown = async () => {
    const md = [
      `# ${current.page} — ${current.headline}`,
      '',
      current.subheadline,
      '',
      ...current.sections.flatMap((s) => [`## ${s.heading}`, '', s.body, '']),
      `CTA: ${current.primaryCta}`,
      `Meta Description: ${current.metaDescription}`,
    ].join('\n');
    const ok = await copyToClipboard(md);
    setCopiedMsg(ok ? `${current.page} copy copied as Markdown.` : 'Clipboard unavailable.');
    window.setTimeout(() => setCopiedMsg(null), 2500);
  };

  const hasDraft = current.headline.trim().length > 0;
  const sourceMeta = hasDraft ? sourceLabel(current.source) : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {ROCKS_PAGES.map((pageKey) => {
            const drafted = pages[pageKey].headline.trim().length > 0;
            const active = selectedPage === pageKey;
            return (
              <button
                key={pageKey}
                type="button"
                onClick={() => setSelectedPage(pageKey)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-[#121815] text-[#C4D3CA] border-[#233029] hover:border-emerald-500/40'
                }`}
              >
                {pageKey}
                {drafted ? ' ·' : ''}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            downloadJsonFile('rocks-computers-5-page-copy.json', {
              exportedAt: new Date().toISOString(),
              pages,
            })
          }
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#C4D3CA] bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export All 5 Pages
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4 self-start">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#EEF4F0]">
              {selectedPage} Page Brief
            </h2>
            <p className="text-xs text-[#9FB0A6] leading-relaxed mt-0.5">
              {ROCKS_PAGE_BRIEFS[selectedPage]}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Tone
            </label>
            <input
              type="text"
              value={current.tone}
              maxLength={120}
              onChange={(e) => updateCurrent({ tone: e.target.value })}
              className="w-full px-3 py-2 text-sm text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Target audience
            </label>
            <input
              type="text"
              value={current.audience}
              maxLength={240}
              onChange={(e) => updateCurrent({ audience: e.target.value })}
              className="w-full px-3 py-2 text-sm text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Key points to include (optional)
            </label>
            <textarea
              rows={4}
              value={current.notes}
              maxLength={1000}
              onChange={(e) => updateCurrent({ notes: e.target.value })}
              placeholder="e.g., Mention local turnaround, SSL/backup baseline, mobile-first loading"
              className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none resize-y"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            {loading ? 'Drafting Copy...' : `Generate ${selectedPage} Copy`}
          </button>
        </div>

        <div className="lg:col-span-7 bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4">
          {!hasDraft ? (
            <div className="py-12 text-center space-y-2">
              <FileCode2 className="w-7 h-7 text-[#6E8377] mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-[#EEF4F0]">
                No draft saved for {selectedPage} yet
              </p>
              <p className="text-xs text-[#9FB0A6]">
                Click Generate to create structured starter copy you can edit inline.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#233029] pb-3">
                <div className="flex items-center gap-2 text-xs font-mono">
                  {sourceMeta && (
                    <span className={sourceMeta.className}>{sourceMeta.text}</span>
                  )}
                  {current.updatedAt && (
                    <>
                      <span className="text-[#6E8377]">·</span>
                      <span className="text-[#9FB0A6] tabular-nums">
                        {current.updatedAt}
                      </span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  Copy Markdown
                </button>
              </div>

              {copiedMsg && (
                <p className="text-xs text-emerald-400">{copiedMsg}</p>
              )}
              {current.notice && (
                <p className="text-xs text-amber-300">{current.notice}</p>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
                    Headline
                  </label>
                  <input
                    type="text"
                    value={current.headline}
                    onChange={(e) => updateCurrent({ headline: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-semibold text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
                    Subheadline
                  </label>
                  <textarea
                    rows={2}
                    value={current.subheadline}
                    onChange={(e) => updateCurrent({ subheadline: e.target.value })}
                    className="w-full px-3 py-2 text-sm text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none resize-y"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#9FB0A6]">
                    Page Sections
                  </div>
                  {current.sections.map((section, idx) => (
                    <div
                      key={idx}
                      className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-3 space-y-2"
                    >
                      <input
                        type="text"
                        value={section.heading}
                        aria-label={`Section ${idx + 1} heading`}
                        onChange={(e) => {
                          const next = current.sections.map((s, i) =>
                            i === idx ? { ...s, heading: e.target.value } : s
                          );
                          updateCurrent({ sections: next });
                        }}
                        className="w-full text-sm font-semibold text-emerald-300 bg-transparent outline-none"
                      />
                      <textarea
                        rows={2}
                        value={section.body}
                        aria-label={`Section ${idx + 1} body`}
                        onChange={(e) => {
                          const next = current.sections.map((s, i) =>
                            i === idx ? { ...s, body: e.target.value } : s
                          );
                          updateCurrent({ sections: next });
                        }}
                        className="w-full text-xs text-[#C4D3CA] bg-transparent outline-none resize-y leading-relaxed"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
                      Primary CTA label
                    </label>
                    <input
                      type="text"
                      value={current.primaryCta}
                      onChange={(e) => updateCurrent({ primaryCta: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
                      Search description ({current.metaDescription.length} chars)
                    </label>
                    <input
                      type="text"
                      value={current.metaDescription}
                      onChange={(e) =>
                        updateCurrent({ metaDescription: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
