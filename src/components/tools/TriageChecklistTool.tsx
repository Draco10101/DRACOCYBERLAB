import { useState, useEffect } from 'react';
import { CheckSquare, Download, Plus, RotateCcw, Square } from 'lucide-react';
import { DEFAULT_TRIAGE_ITEMS, TriageItem } from '../../data/portfolioData';

const TRIAGE_STORAGE_KEY = 'draco_lab_triage_checklist_v2';

export function TriageChecklistTool() {
  const [items, setItems] = useState<TriageItem[]>(() => {
    try {
      const raw = localStorage.getItem(TRIAGE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TriageItem[]) : DEFAULT_TRIAGE_ITEMS;
    } catch {
      return DEFAULT_TRIAGE_ITEMS;
    }
  });

  const [platformFilter, setPlatformFilter] = useState<
    'All' | 'Toshiba Tecra A9 (PC)' | 'Mobicel P12 (Android)'
  >('All');
  const [newLabel, setNewLabel] = useState('');
  const [newPlatform, setNewPlatform] = useState<
    'Toshiba Tecra A9 (PC)' | 'Mobicel P12 (Android)'
  >('Toshiba Tecra A9 (PC)');

  useEffect(() => {
    try {
      localStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota issues
    }
  }, [items]);

  const visibleItems = items.filter(
    (item) => platformFilter === 'All' || item.platform === platformFilter
  );

  const completedCount = visibleItems.filter((item) => item.checked).length;

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setItems((prev) => [
      ...prev,
      {
        id: `chk-custom-${Date.now()}`,
        platform: newPlatform,
        label: newLabel.trim(),
        detail: 'Custom pre-change verification item.',
        checked: false,
      },
    ]);
    setNewLabel('');
  };

  const resetChecks = () => {
    setItems((prev) => prev.map((item) => ({ ...item, checked: false })));
  };

  const exportReport = () => {
    const lines = [
      'DRACO10101 · DRACO CYBER LAB — PRE-CHANGE HARDWARE TRIAGE REPORT',
      `Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
      '',
      ...items.map(
        (item) =>
          `[${item.checked ? 'PASS' : 'PENDING'}] (${item.platform}) ${item.label}\n    ${item.detail}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'draco10101-triage-report.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#233029]">
        <div>
          <h3 className="text-xl font-semibold text-[#EEF4F0] tracking-tight">
            Pre-Change Device & Restore Checklist
          </h3>
          <p className="text-sm text-[#9FB0A6] mt-1">
            Verify storage, baseline backups, and Shizuku/profile readiness on the Tecra A9 and Mobicel P12 before editing anything.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetChecks}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Uncheck All</span>
          </button>
          <button
            type="button"
            onClick={exportReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export .txt</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto max-w-full">
          {(
            ['All', 'Toshiba Tecra A9 (PC)', 'Mobicel P12 (Android)'] as const
          ).map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setPlatformFilter(plat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                platformFilter === plat
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              {plat}
            </button>
          ))}
        </div>

        <div className="text-xs font-medium text-[#D1DCD5] tabular-nums">
          Completed: {completedCount} / {visibleItems.length}
        </div>
      </div>

      <div className="divide-y divide-[#233029] border border-[#233029] rounded-xl bg-[#0B0F0D]">
        {visibleItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => toggleItem(item.id)}
            className="w-full text-left px-4 py-3.5 flex items-start gap-3.5 hover:bg-[#121815] transition-colors cursor-pointer"
          >
            {item.checked ? (
              <CheckSquare
                className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <Square
                className="w-5 h-5 text-[#6E8377] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-sm font-medium ${
                    item.checked
                      ? 'line-through text-[#6E8377]'
                      : 'text-[#EEF4F0]'
                  }`}
                >
                  {item.label}
                </span>
                <span className="text-xs text-[#9FB0A6]">· {item.platform}</span>
              </div>
              <p className="text-xs text-[#9FB0A6] mt-0.5 leading-relaxed">
                {item.detail}
              </p>
            </div>
          </button>
        ))}
      </div>

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
        <select
          value={newPlatform}
          onChange={(e) =>
            setNewPlatform(
              e.target.value as
                | 'Toshiba Tecra A9 (PC)'
                | 'Mobicel P12 (Android)'
            )
          }
          className="px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
        >
          <option value="Toshiba Tecra A9 (PC)">Toshiba Tecra A9 (PC)</option>
          <option value="Mobicel P12 (Android)">Mobicel P12 (Android)</option>
        </select>
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Add a custom verification step..."
          className="flex-1 px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Check</span>
        </button>
      </form>
    </div>
  );
}
