import { useState } from 'react';
import {
  Copy,
  Download,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type {
  AssistantConnectionState,
  DiagnosticsInput,
  DiagnosticsRecord,
} from '../../types/rocks';
import { requestDiagnosticsSummary } from '../../utils/rocksClient';
import {
  copyToClipboard,
  downloadJsonFile,
  priorityTextClass,
  sourceLabel,
} from './rocksShared';

interface DiagnosticsTabProps {
  records: DiagnosticsRecord[];
  onRecordsChange: (next: DiagnosticsRecord[]) => void;
  onStatusUpdate: (state: AssistantConnectionState, message?: string) => void;
}

const EMPTY_INPUT: DiagnosticsInput = {
  deviceLabel: '',
  machineType: 'Laptop',
  os: 'Windows 10',
  symptoms: '',
  observations: '',
};

export function DiagnosticsTab({
  records,
  onRecordsChange,
  onStatusUpdate,
}: DiagnosticsTabProps) {
  const [input, setInput] = useState<DiagnosticsInput>(EMPTY_INPUT);
  const [activeId, setActiveId] = useState<string | null>(records[0]?.id ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const activeRecord = records.find((r) => r.id === activeId) ?? records[0] ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.deviceLabel.trim()) {
      setError('Enter a device or client label.');
      return;
    }
    if (!input.symptoms.trim()) {
      setError('Describe the reported symptoms or issue.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await requestDiagnosticsSummary(input);
      const record: DiagnosticsRecord = {
        id: `diag-${Date.now()}`,
        input: {
          deviceLabel: input.deviceLabel.trim(),
          machineType: input.machineType.trim(),
          os: input.os.trim(),
          symptoms: input.symptoms.trim(),
          observations: input.observations.trim(),
        },
        summary: response.data,
        source: response.source,
        notice: response.notice,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      onRecordsChange([record, ...records].slice(0, 20));
      setActiveId(record.id);
      onStatusUpdate(response.statusState, response.notice);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyClientNote = async () => {
    if (!activeRecord) return;
    const text = [
      `Rocks Computers — Diagnostics Summary (${activeRecord.input.deviceLabel})`,
      `Severity: ${activeRecord.summary.severity}`,
      `Estimated Turnaround: ${activeRecord.summary.estimatedTurnaround}`,
      '',
      activeRecord.summary.clientExplanation,
      '',
      'Recommended Next Steps:',
      ...activeRecord.summary.repairSteps.map((s, i) => `${i + 1}. ${s}`),
      '',
      `Prevention Tip: ${activeRecord.summary.hardeningRecommendation}`,
    ].join('\n');
    const ok = await copyToClipboard(text);
    setCopiedMsg(ok ? 'Client-safe summary copied.' : 'Clipboard unavailable.');
    window.setTimeout(() => setCopiedMsg(null), 2500);
  };

  const handleDelete = (id: string) => {
    const next = records.filter((r) => r.id !== id);
    onRecordsChange(next);
    if (activeId === id) setActiveId(next[0]?.id ?? null);
  };

  const activeSource = activeRecord ? sourceLabel(activeRecord.source) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4 self-start"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-[#EEF4F0]">
            Diagnostics Input
          </h2>
          <p className="text-sm text-[#9FB0A6]">
            Turn rough fault notes into a structured repair checklist and client-safe summary.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
            Client / device label *
          </label>
          <input
            type="text"
            value={input.deviceLabel}
            maxLength={120}
            onChange={(e) => setInput({ ...input, deviceLabel: e.target.value })}
            placeholder="e.g., Office Laptop — Toshiba Tecra A9"
            className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Machine type
            </label>
            <input
              type="text"
              value={input.machineType}
              maxLength={80}
              onChange={(e) => setInput({ ...input, machineType: e.target.value })}
              placeholder="Laptop / Desktop"
              className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Operating system
            </label>
            <input
              type="text"
              value={input.os}
              maxLength={80}
              onChange={(e) => setInput({ ...input, os: e.target.value })}
              placeholder="Windows 10 / Linux"
              className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
            Reported symptoms *
          </label>
          <textarea
            value={input.symptoms}
            maxLength={1800}
            rows={4}
            onChange={(e) => setInput({ ...input, symptoms: e.target.value })}
            placeholder="e.g., Slow boot taking 4+ minutes, fan running loud, occasional browser popup alerts"
            className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none resize-y"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
            Scan / check observations (optional)
          </label>
          <textarea
            value={input.observations}
            maxLength={1800}
            rows={3}
            onChange={(e) => setInput({ ...input, observations: e.target.value })}
            placeholder="e.g., SMART status warning, 8 GB free on C:, 14 startup apps enabled"
            className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none resize-y"
          />
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          {loading ? 'Summarizing...' : 'Generate Diagnostics Summary'}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {!activeRecord ? (
          <div className="bg-[#121815] border border-[#233029] rounded-xl p-10 text-center space-y-2">
            <Stethoscope className="w-7 h-7 text-[#6E8377] mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[#EEF4F0]">
              No diagnostics summaries saved yet
            </p>
            <p className="text-xs text-[#9FB0A6]">
              Fill in device symptoms on the left to create your first structured summary.
            </p>
          </div>
        ) : (
          <div className="bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#233029] pb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#EEF4F0]">
                  {activeRecord.input.deviceLabel}
                </h3>
                <div className="flex items-center gap-2 text-xs font-mono flex-wrap mt-0.5">
                  {activeSource && (
                    <span className={activeSource.className}>{activeSource.text}</span>
                  )}
                  <span className="text-[#6E8377]">·</span>
                  <span className={priorityTextClass(activeRecord.summary.severity)}>
                    Severity: {activeRecord.summary.severity}
                  </span>
                  <span className="text-[#6E8377]">·</span>
                  <span className="text-[#9FB0A6]">
                    {activeRecord.summary.estimatedTurnaround}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyClientNote}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  Copy Note
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonFile(
                      `rocks-diagnostics-${activeRecord.id}.json`,
                      activeRecord
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C4D3CA] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export
                </button>
              </div>
            </div>

            {copiedMsg && (
              <p className="text-xs text-emerald-400">{copiedMsg}</p>
            )}
            {activeRecord.notice && (
              <p className="text-xs text-amber-300">{activeRecord.notice}</p>
            )}

            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-[#9FB0A6] mb-1">
                  Likely Root Cause
                </div>
                <p className="text-sm text-[#EEF4F0] leading-relaxed">
                  {activeRecord.summary.rootCauseSummary}
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#9FB0A6] mb-1.5">
                  Repair Checklist
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-sm text-[#C4D3CA]">
                  {activeRecord.summary.repairSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-3.5 space-y-1">
                <div className="text-xs font-semibold text-emerald-400">
                  Client-Safe Explanation
                </div>
                <p className="text-sm text-[#C4D3CA] leading-relaxed">
                  {activeRecord.summary.clientExplanation}
                </p>
              </div>

              <div className="text-xs text-[#9FB0A6] leading-relaxed">
                <span className="font-semibold text-[#EEF4F0]">Hardening tip: </span>
                {activeRecord.summary.hardeningRecommendation}
              </div>
            </div>
          </div>
        )}

        {records.length > 0 && (
          <div className="bg-[#121815] border border-[#233029] rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#233029] bg-[#18201B] text-xs font-semibold text-[#9FB0A6]">
              Saved Summaries ({records.length})
            </div>
            <div className="divide-y divide-[#233029] max-h-60 overflow-y-auto">
              {records.map((rec) => (
                <div
                  key={rec.id}
                  className={`px-4 py-2.5 flex items-center justify-between gap-3 ${
                    rec.id === activeRecord?.id ? 'bg-[#18201B]/70' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveId(rec.id)}
                    className="min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <div className="text-sm font-medium text-[#EEF4F0] truncate">
                      {rec.input.deviceLabel}
                    </div>
                    <div className="text-xs font-mono text-[#6E8377] tabular-nums">
                      {rec.createdAt} · {rec.source === 'gemini' ? 'Gemini' : 'Fallback'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rec.id)}
                    aria-label={`Delete ${rec.input.deviceLabel}`}
                    className="p-1.5 text-[#9FB0A6] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
