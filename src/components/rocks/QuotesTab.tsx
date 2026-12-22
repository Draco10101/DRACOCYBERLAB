import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AssistantConnectionState,
  QuoteDraft,
  QuoteInput,
  QuoteLineItem,
  RocksCurrency,
} from '../../types/rocks';
import { requestClientQuote } from '../../utils/rocksClient';
import { copyToClipboard, downloadJsonFile, sourceLabel } from './rocksShared';

interface QuotesTabProps {
  quotes: QuoteDraft[];
  onQuotesChange: (next: QuoteDraft[]) => void;
  onStatusUpdate: (state: AssistantConnectionState, message?: string) => void;
}

const DEFAULT_QUOTE_INPUT: QuoteInput = {
  clientName: '',
  serviceType: 'Website Build & Launch',
  scopeNotes: '',
  partsNotes: '',
  currency: 'ZAR',
  urgency: 'Standard',
  laborHours: 8,
  warrantyIncluded: true,
};

function formatMoney(currency: RocksCurrency, amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function QuotesTab({
  quotes,
  onQuotesChange,
  onStatusUpdate,
}: QuotesTabProps) {
  const [input, setInput] = useState<QuoteInput>(DEFAULT_QUOTE_INPUT);
  const [activeId, setActiveId] = useState<string | null>(quotes[0]?.id ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const activeQuote = quotes.find((q) => q.id === activeId) ?? quotes[0] ?? null;

  const subtotal = useMemo(() => {
    if (!activeQuote) return 0;
    return activeQuote.lineItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
  }, [activeQuote]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.clientName.trim()) {
      setError('Enter a client name.');
      return;
    }
    if (!input.scopeNotes.trim()) {
      setError('Describe the scope of work.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await requestClientQuote(input);
      const draft: QuoteDraft = {
        id: `quote-${Date.now()}`,
        clientName: input.clientName.trim(),
        serviceType: input.serviceType.trim(),
        currency: input.currency,
        headline: response.data.headline,
        turnaround: response.data.turnaround,
        lineItems: response.data.lineItems,
        assumptions: response.data.assumptions,
        exclusions: response.data.exclusions,
        clientMessage: response.data.clientMessage,
        source: response.source,
        notice: response.notice,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      onQuotesChange([draft, ...quotes].slice(0, 20));
      setActiveId(draft.id);
      onStatusUpdate(response.statusState, response.notice);
    } finally {
      setLoading(false);
    }
  };

  const mutateActive = (updater: (q: QuoteDraft) => QuoteDraft) => {
    if (!activeQuote) return;
    onQuotesChange(quotes.map((q) => (q.id === activeQuote.id ? updater(q) : q)));
  };

  const updateLineItem = (itemId: string, patch: Partial<QuoteLineItem>) => {
    mutateActive((q) => ({
      ...q,
      lineItems: q.lineItems.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item
      ),
    }));
  };

  const addLineItem = () => {
    mutateActive((q) => ({
      ...q,
      lineItems: [
        ...q.lineItems,
        {
          id: `li-${Date.now()}`,
          label: 'Additional service item',
          quantity: 1,
          unitPrice: 0,
        },
      ],
    }));
  };

  const removeLineItem = (itemId: string) => {
    mutateActive((q) => ({
      ...q,
      lineItems: q.lineItems.filter((item) => item.id !== itemId),
    }));
  };

  const handleCopyQuote = async () => {
    if (!activeQuote) return;
    const lines = [
      activeQuote.headline,
      `Turnaround: ${activeQuote.turnaround}`,
      '',
      'Line Items:',
      ...activeQuote.lineItems.map(
        (li) =>
          `- ${li.label}: ${li.quantity} x ${formatMoney(
            activeQuote.currency,
            li.unitPrice
          )} = ${formatMoney(activeQuote.currency, li.quantity * li.unitPrice)}`
      ),
      '',
      `Total: ${formatMoney(activeQuote.currency, subtotal)}`,
      '',
      activeQuote.clientMessage,
    ].join('\n');
    const ok = await copyToClipboard(lines);
    setCopiedMsg(ok ? 'Quote message copied.' : 'Clipboard unavailable.');
    window.setTimeout(() => setCopiedMsg(null), 2500);
  };

  const handleDeleteQuote = (id: string) => {
    const next = quotes.filter((q) => q.id !== id);
    onQuotesChange(next);
    if (activeId === id) setActiveId(next[0]?.id ?? null);
  };

  const activeSource = activeQuote ? sourceLabel(activeQuote.source) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-5 bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4 self-start"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-[#EEF4F0]">
            Quote Brief
          </h2>
          <p className="text-sm text-[#9FB0A6]">
            Draft an itemized estimate with editable pricing, assumptions, and client message.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
            Client name *
          </label>
          <input
            type="text"
            value={input.clientName}
            maxLength={120}
            onChange={(e) => setInput({ ...input, clientName: e.target.value })}
            placeholder="e.g., Brightpath Bakery"
            className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
            Service type
          </label>
          <input
            type="text"
            value={input.serviceType}
            maxLength={120}
            onChange={(e) => setInput({ ...input, serviceType: e.target.value })}
            placeholder="Website Build / Security Hardening / PC Repair"
            className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Currency
            </label>
            <select
              value={input.currency}
              onChange={(e) =>
                setInput({ ...input, currency: e.target.value as RocksCurrency })
              }
              className="w-full px-2.5 py-2 text-sm text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            >
              <option value="ZAR">ZAR</option>
              <option value="USD">USD</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Urgency
            </label>
            <select
              value={input.urgency}
              onChange={(e) =>
                setInput({
                  ...input,
                  urgency: e.target.value as QuoteInput['urgency'],
                })
              }
              className="w-full px-2.5 py-2 text-sm text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            >
              <option value="Standard">Standard</option>
              <option value="Priority">Priority</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
              Est. hours
            </label>
            <input
              type="number"
              min={0.5}
              max={500}
              step={0.5}
              value={input.laborHours}
              onChange={(e) =>
                setInput({
                  ...input,
                  laborHours: Math.max(0.5, Number(e.target.value) || 0.5),
                })
              }
              className="w-full px-2.5 py-2 text-sm font-mono tabular-nums text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
            Scope notes *
          </label>
          <textarea
            value={input.scopeNotes}
            maxLength={1500}
            rows={4}
            onChange={(e) => setInput({ ...input, scopeNotes: e.target.value })}
            placeholder="e.g., 5-page responsive site (Home, Services, About, Contact, Security), SSL setup, backup routine"
            className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none resize-y"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
            Parts / hosting notes (optional)
          </label>
          <input
            type="text"
            value={input.partsNotes}
            maxLength={800}
            onChange={(e) => setInput({ ...input, partsNotes: e.target.value })}
            placeholder="e.g., Domain registration + annual shared hosting"
            className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#C4D3CA] cursor-pointer">
          <input
            type="checkbox"
            checked={input.warrantyIncluded}
            onChange={(e) =>
              setInput({ ...input, warrantyIncluded: e.target.checked })
            }
            className="accent-emerald-500"
          />
          Include 30-day post-delivery check-in
        </label>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          {loading ? 'Drafting...' : 'Draft Client Quote'}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {!activeQuote ? (
          <div className="bg-[#121815] border border-[#233029] rounded-xl p-10 text-center space-y-2">
            <FileSpreadsheet className="w-7 h-7 text-[#6E8377] mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[#EEF4F0]">
              No quote drafts yet
            </p>
            <p className="text-xs text-[#9FB0A6]">
              Enter a client brief to generate an editable itemized quote.
            </p>
          </div>
        ) : (
          <div className="bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#233029] pb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#EEF4F0]">
                  {activeQuote.headline}
                </h3>
                <div className="flex items-center gap-2 text-xs font-mono mt-0.5 flex-wrap">
                  {activeSource && (
                    <span className={activeSource.className}>{activeSource.text}</span>
                  )}
                  <span className="text-[#6E8377]">·</span>
                  <span className="text-[#9FB0A6]">
                    Turnaround: {activeQuote.turnaround}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyQuote}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonFile(`rocks-quote-${activeQuote.id}.json`, {
                      ...activeQuote,
                      subtotal,
                    })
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
            {activeQuote.notice && (
              <p className="text-xs text-amber-300">{activeQuote.notice}</p>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#9FB0A6]">
                  Editable Line Items
                </span>
                <button
                  type="button"
                  onClick={addLineItem}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add line
                </button>
              </div>

              <div className="divide-y divide-[#233029] border border-[#233029] rounded-lg overflow-hidden bg-[#0B0F0D]">
                {activeQuote.lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 grid grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={item.label}
                      aria-label="Line item description"
                      onChange={(e) =>
                        updateLineItem(item.id, { label: e.target.value })
                      }
                      className="col-span-12 sm:col-span-6 px-2 py-1 text-xs text-[#EEF4F0] bg-[#121815] border border-[#233029] rounded outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={item.quantity}
                      aria-label="Quantity"
                      onChange={(e) =>
                        updateLineItem(item.id, {
                          quantity: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="col-span-4 sm:col-span-2 px-2 py-1 text-xs font-mono tabular-nums text-[#EEF4F0] bg-[#121815] border border-[#233029] rounded outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={item.unitPrice}
                      aria-label="Unit price"
                      onChange={(e) =>
                        updateLineItem(item.id, {
                          unitPrice: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="col-span-5 sm:col-span-3 px-2 py-1 text-xs font-mono tabular-nums text-[#EEF4F0] bg-[#121815] border border-[#233029] rounded outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeLineItem(item.id)}
                      aria-label="Remove line item"
                      className="col-span-3 sm:col-span-1 flex justify-end p-1 text-[#9FB0A6] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <div className="px-3 py-2.5 bg-[#18201B] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#9FB0A6]">
                    Estimated Total
                  </span>
                  <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                    {formatMoney(activeQuote.currency, subtotal)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-semibold text-[#9FB0A6] mb-1">Assumptions</div>
                <ul className="list-disc list-inside space-y-1 text-[#C4D3CA]">
                  {activeQuote.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-[#9FB0A6] mb-1">Exclusions</div>
                <ul className="list-disc list-inside space-y-1 text-[#C4D3CA]">
                  {activeQuote.exclusions.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-3.5 space-y-1">
              <div className="text-xs font-semibold text-emerald-400">
                Ready-to-Send Client Message
              </div>
              <textarea
                rows={3}
                value={activeQuote.clientMessage}
                onChange={(e) =>
                  mutateActive((q) => ({ ...q, clientMessage: e.target.value }))
                }
                className="w-full text-sm text-[#C4D3CA] bg-transparent outline-none resize-y"
              />
            </div>
          </div>
        )}

        {quotes.length > 0 && (
          <div className="bg-[#121815] border border-[#233029] rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#233029] bg-[#18201B] text-xs font-semibold text-[#9FB0A6]">
              Saved Quotes ({quotes.length})
            </div>
            <div className="divide-y divide-[#233029] max-h-56 overflow-y-auto">
              {quotes.map((q) => {
                const total = q.lineItems.reduce(
                  (sum, li) => sum + li.quantity * li.unitPrice,
                  0
                );
                return (
                  <div
                    key={q.id}
                    className={`px-4 py-2.5 flex items-center justify-between gap-3 ${
                      q.id === activeQuote?.id ? 'bg-[#18201B]/70' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveId(q.id)}
                      className="min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <div className="text-sm font-medium text-[#EEF4F0] truncate">
                        {q.clientName} — {q.serviceType}
                      </div>
                      <div className="text-xs font-mono text-[#6E8377] tabular-nums">
                        {formatMoney(q.currency, total)} · {q.createdAt}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuote(q.id)}
                      aria-label={`Delete quote for ${q.clientName}`}
                      className="p-1.5 text-[#9FB0A6] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
