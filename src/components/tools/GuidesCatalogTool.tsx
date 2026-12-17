import { useState } from 'react';
import { BookOpen, Check, Copy, ExternalLink, Search, Smartphone, Terminal } from 'lucide-react';
import {
  CHROME_MV3_FILES,
  CLI_AND_CONSOLE_SNIPPETS,
  MACRODROID_TEMPLATES,
  MacroDroidTemplate,
} from '../../data/labArchivesData';

type GuideTab = 'macrodroid' | 'chrome-mv3' | 'cli-console';

const MACRO_CATEGORIES: Array<'All' | MacroDroidTemplate['category']> = [
  'All',
  'Security & Anti-Theft',
  'Remote & Network',
  'Device Utility',
  'Messaging',
];

export function GuidesCatalogTool() {
  const [activeTab, setActiveTab] = useState<GuideTab>('macrodroid');
  const [macroSearch, setMacroSearch] = useState('');
  const [macroCategory, setMacroCategory] =
    useState<'All' | MacroDroidTemplate['category']>('All');
  const [selectedMv3File, setSelectedMv3File] = useState(
    CHROME_MV3_FILES[0].filename
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const filteredMacros = MACRODROID_TEMPLATES.filter((item) => {
    const matchesCat =
      macroCategory === 'All' || item.category === macroCategory;
    const q = macroSearch.trim().toLowerCase();
    const matchesText =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.features.some((f) => f.toLowerCase().includes(q));
    return matchesCat && matchesText;
  });

  const activeMv3Spec =
    CHROME_MV3_FILES.find((f) => f.filename === selectedMv3File) ??
    CHROME_MV3_FILES[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#233029] pb-5">
        <div>
          <p className="text-xs font-semibold text-emerald-400">
            Offline Reference Library · Android, Chrome & Console
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#EEF4F0] tracking-tight mt-1">
            Automation Templates & Developer Guides
          </h1>
          <p className="text-sm text-[#9FB0A6] mt-1 max-w-2xl">
            Integrated offline references from your lab bundle: MacroDroid automation templates, Chrome Manifest V3 starter files, Windows Console setup, and Python CLI utilities.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto max-w-full shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('macrodroid')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'macrodroid'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>MacroDroid Catalog</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chrome-mv3')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'chrome-mv3'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Chrome MV3 Starter</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cli-console')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'cli-console'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Console & Python CLI</span>
          </button>
        </div>
      </div>

      {activeTab === 'macrodroid' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-[#6E8377] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={macroSearch}
                onChange={(e) => setMacroSearch(e.target.value)}
                placeholder="Filter macros (e.g., Wake PC, Anti-Scam)..."
                aria-label="Filter MacroDroid templates"
                className="w-full h-9 pl-9 pr-3 text-xs sm:text-sm bg-[#0B0F0D] text-[#EEF4F0] placeholder:text-[#6E8377] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {MACRO_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setMacroCategory(category)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    macroCategory === category
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-[#0B0F0D] text-[#9FB0A6] border-[#233029] hover:text-[#EEF4F0]'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMacros.map((macro) => (
              <div
                key={macro.id}
                className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-400 font-medium">
                      {macro.category}
                    </span>
                    <span className="font-mono text-[#6E8377] tabular-nums">
                      Template #{macro.templateId}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-[#EEF4F0]">
                    {macro.name}
                  </h2>

                  <p className="text-xs sm:text-sm text-[#9FB0A6] leading-relaxed">
                    {macro.summary}
                  </p>

                  <ul className="space-y-1 pt-2 border-t border-[#233029] text-xs text-[#C4D3CA]">
                    {macro.features.map((feat) => (
                      <li key={feat}>• {feat}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-[#233029] flex items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        macro.id,
                        `${macro.name} — ${macro.templateUrl}\n${macro.features.join('\n')}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-[#D1DCD5] hover:text-white cursor-pointer"
                  >
                    {copiedId === macro.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Copied Spec</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Copy Notes</span>
                      </>
                    )}
                  </button>

                  <a
                    href={macro.templateUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-400 font-semibold hover:underline"
                  >
                    <span>Template Store</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'chrome-mv3' && (
        <div className="space-y-5">
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-2 text-xs sm:text-sm text-[#C4D3CA]">
            <div className="font-semibold text-[#EEF4F0]">
              Load Unpacked Extension in Chrome (Tecra A9 / Desktop)
            </div>
            <p className="text-[#9FB0A6]">
              Save the four files below into one folder (e.g.{' '}
              <code className="font-mono text-emerald-300">C:\DracoLab\page-interactor</code>
              ), open <code className="font-mono text-[#EEF4F0]">chrome://extensions</code>, enable{' '}
              <strong className="text-[#EEF4F0]">Developer mode</strong>, and click{' '}
              <strong className="text-[#EEF4F0]">Load unpacked</strong>.
            </p>
          </div>

          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[#18201B] border-b border-[#233029] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {CHROME_MV3_FILES.map((file) => (
                  <button
                    key={file.filename}
                    type="button"
                    onClick={() => setSelectedMv3File(file.filename)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                      activeMv3Spec.filename === file.filename
                        ? 'bg-emerald-600 text-white'
                        : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                    }`}
                  >
                    {file.filename}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  void handleCopy(`mv3-${activeMv3Spec.filename}`, activeMv3Spec.code)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#EEF4F0] bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-md cursor-pointer"
              >
                {copiedId === `mv3-${activeMv3Spec.filename}` ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copy {activeMv3Spec.filename}</span>
                  </>
                )}
              </button>
            </div>

            <div className="px-4 py-2 text-xs text-[#9FB0A6] border-b border-[#233029]">
              {activeMv3Spec.purpose}
            </div>

            <pre className="p-4 text-xs font-mono text-emerald-200 overflow-x-auto leading-relaxed">
              {activeMv3Spec.code}
            </pre>
          </div>
        </div>
      )}

      {activeTab === 'cli-console' && (
        <div className="space-y-4">
          {CLI_AND_CONSOLE_SNIPPETS.map((snippet) => (
            <div
              key={snippet.id}
              className="bg-[#0B0F0D] border border-[#233029] rounded-xl overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#18201B] border-b border-[#233029] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-emerald-400">
                    {snippet.platform}
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#EEF4F0] mt-0.5">
                    {snippet.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(snippet.id, snippet.code)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#EEF4F0] bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-md whitespace-nowrap cursor-pointer"
                >
                  {copiedId === snippet.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>

              <div className="px-4 py-2 text-xs text-[#9FB0A6] border-b border-[#233029]">
                {snippet.summary}
              </div>

              <pre className="p-4 text-xs font-mono text-emerald-200 overflow-x-auto leading-relaxed">
                {snippet.code}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
