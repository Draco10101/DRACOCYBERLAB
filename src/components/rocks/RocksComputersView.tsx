import { useCallback, useEffect, useState } from 'react';
import {
  FileCode2,
  FileSpreadsheet,
  ListChecks,
  RefreshCw,
  Stethoscope,
} from 'lucide-react';
import {
  DEFAULT_PAGE_COPY_MAP,
  DEFAULT_ROCKS_TASKS,
  ROCKS_STORAGE_KEYS,
} from '../../data/rocksDefaults';
import type {
  AssistantConnectionState,
  DiagnosticsRecord,
  PageCopyDraft,
  QuoteDraft,
  RocksPageKey,
  RocksTask,
  TriageResult,
} from '../../types/rocks';
import { readLocalJson, writeLocalJson } from '../../utils/browserHelpers';
import { checkRocksAssistantStatus } from '../../utils/rocksClient';
import { DiagnosticsTab } from './DiagnosticsTab';
import { PageCopyTab } from './PageCopyTab';
import { QuotesTab } from './QuotesTab';
import { TasksTriageTab } from './TasksTriageTab';

type RocksTabId = 'tasks' | 'diagnostics' | 'quotes' | 'copy';

const STATUS_DISPLAY: Record<
  AssistantConnectionState,
  { label: string; color: string }
> = {
  checking: { label: 'Checking assistant...', color: 'text-[#9FB0A6]' },
  online: { label: 'Gemini Ready', color: 'text-emerald-400' },
  offline: { label: 'Offline · Local fallback', color: 'text-amber-400' },
  unconfigured: { label: 'Key Needed · Local fallback', color: 'text-amber-400' },
  rate_limited: { label: 'Rate Limited · Local fallback', color: 'text-amber-400' },
  timed_out: { label: 'Timed Out · Local fallback', color: 'text-amber-400' },
  error: { label: 'Unavailable · Local fallback', color: 'text-amber-400' },
};

export function RocksComputersView() {
  const [activeTab, setActiveTab] = useState<RocksTabId>('tasks');
  const [connectionState, setConnectionState] =
    useState<AssistantConnectionState>('checking');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const [tasks, setTasks] = useState<RocksTask[]>(() =>
    readLocalJson(ROCKS_STORAGE_KEYS.tasks, DEFAULT_ROCKS_TASKS)
  );
  const [triage, setTriage] = useState<TriageResult | null>(() =>
    readLocalJson<TriageResult | null>(ROCKS_STORAGE_KEYS.triage, null)
  );
  const [diagnostics, setDiagnostics] = useState<DiagnosticsRecord[]>(() =>
    readLocalJson(ROCKS_STORAGE_KEYS.diagnostics, [])
  );
  const [quotes, setQuotes] = useState<QuoteDraft[]>(() =>
    readLocalJson(ROCKS_STORAGE_KEYS.quotes, [])
  );
  const [pageCopy, setPageCopy] = useState<Record<RocksPageKey, PageCopyDraft>>(
    () => {
      const saved = readLocalJson<Partial<Record<RocksPageKey, PageCopyDraft>>>(
        ROCKS_STORAGE_KEYS.pageCopy,
        {}
      );
      return { ...DEFAULT_PAGE_COPY_MAP, ...saved };
    }
  );

  useEffect(() => writeLocalJson(ROCKS_STORAGE_KEYS.tasks, tasks), [tasks]);
  useEffect(() => writeLocalJson(ROCKS_STORAGE_KEYS.triage, triage), [triage]);
  useEffect(
    () => writeLocalJson(ROCKS_STORAGE_KEYS.diagnostics, diagnostics),
    [diagnostics]
  );
  useEffect(() => writeLocalJson(ROCKS_STORAGE_KEYS.quotes, quotes), [quotes]);
  useEffect(
    () => writeLocalJson(ROCKS_STORAGE_KEYS.pageCopy, pageCopy),
    [pageCopy]
  );

  const runStatusCheck = useCallback(async () => {
    setConnectionState('checking');
    const result = await checkRocksAssistantStatus();
    setConnectionState(result.state);
    setStatusMessage(result.message);
  }, []);

  useEffect(() => {
    void runStatusCheck();
    const onOnline = () => void runStatusCheck();
    const onOffline = () => {
      setConnectionState('offline');
      setStatusMessage('Browser is offline. Local fallback drafts are ready.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [runStatusCheck]);

  const handleStatusUpdate = useCallback(
    (state: AssistantConnectionState, message?: string) => {
      setConnectionState(state);
      if (message) setStatusMessage(message);
    },
    []
  );

  const doneCount = tasks.filter((t) => t.status === 'Done').length;
  const inProgressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const draftedPagesCount = Object.values(pageCopy).filter(
    (p) => p.headline.trim().length > 0
  ).length;
  const pctComplete =
    tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const statusMeta = STATUS_DISPLAY[connectionState];

  const tabs: Array<{
    id: RocksTabId;
    label: string;
    icon: typeof ListChecks;
    count?: number;
  }> = [
    { id: 'tasks', label: 'Launch Tasks & Triage', icon: ListChecks, count: tasks.length },
    { id: 'diagnostics', label: 'Diagnostics Summary', icon: Stethoscope, count: diagnostics.length },
    { id: 'quotes', label: 'Client Quote Drafts', icon: FileSpreadsheet, count: quotes.length },
    { id: 'copy', label: 'Website Page Copy', icon: FileCode2, count: draftedPagesCount },
  ];

  return (
    <div className="space-y-6">
      <section className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#EEF4F0]">
              Rocks Computers
            </h1>
            <p className="text-sm text-[#9FB0A6]">
              Offline-first launch workspace for the Rocks Computers Website, diagnostics summaries, client quotes, and starter copy.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <span className={`text-xs font-mono ${statusMeta.color}`}>
              {statusMeta.label}
            </span>
            <button
              type="button"
              onClick={() => void runStatusCheck()}
              disabled={connectionState === 'checking'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  connectionState === 'checking' ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              Check Connection
            </button>
          </div>
        </div>

        {statusMessage && connectionState !== 'online' && connectionState !== 'checking' && (
          <div className="text-xs text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] rounded-lg px-3.5 py-2">
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-3.5">
            <div className="text-xs text-[#9FB0A6]">Launch Progress</div>
            <div className="font-mono text-xl font-bold text-[#EEF4F0] tabular-nums mt-0.5">
              {pctComplete}%
            </div>
            <div className="text-xs text-[#6E8377] font-mono tabular-nums">
              {doneCount}/{tasks.length} tasks done
            </div>
          </div>
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-3.5">
            <div className="text-xs text-[#9FB0A6]">In Progress</div>
            <div className="font-mono text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
              {inProgressCount}
            </div>
            <div className="text-xs text-[#6E8377]">Active tasks</div>
          </div>
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-3.5">
            <div className="text-xs text-[#9FB0A6]">Diagnostics &amp; Quotes</div>
            <div className="font-mono text-xl font-bold text-[#EEF4F0] tabular-nums mt-0.5">
              {diagnostics.length + quotes.length}
            </div>
            <div className="text-xs text-[#6E8377] font-mono tabular-nums">
              {diagnostics.length} diag · {quotes.length} quotes
            </div>
          </div>
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-3.5">
            <div className="text-xs text-[#9FB0A6]">Site Pages Drafted</div>
            <div className="font-mono text-xl font-bold text-[#EEF4F0] tabular-nums mt-0.5">
              {draftedPagesCount}/5
            </div>
            <div className="text-xs text-[#6E8377]">Sitemap copy</div>
          </div>
        </div>
      </section>

      <nav
        aria-label="Rocks Computers workspace tabs"
        className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#233029]"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-emerald-500 text-[#EEF4F0]'
                  : 'border-transparent text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono text-xs text-[#6E8377] tabular-nums">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === 'tasks' && (
        <TasksTriageTab
          tasks={tasks}
          triage={triage}
          onTasksChange={setTasks}
          onTriageChange={setTriage}
          onStatusUpdate={handleStatusUpdate}
          onResetDefaults={() => {
            setTasks(DEFAULT_ROCKS_TASKS);
            setTriage(null);
          }}
        />
      )}

      {activeTab === 'diagnostics' && (
        <DiagnosticsTab
          records={diagnostics}
          onRecordsChange={setDiagnostics}
          onStatusUpdate={handleStatusUpdate}
        />
      )}

      {activeTab === 'quotes' && (
        <QuotesTab
          quotes={quotes}
          onQuotesChange={setQuotes}
          onStatusUpdate={handleStatusUpdate}
        />
      )}

      {activeTab === 'copy' && (
        <PageCopyTab
          pages={pageCopy}
          onPagesChange={setPageCopy}
          onStatusUpdate={handleStatusUpdate}
        />
      )}
    </div>
  );
}
