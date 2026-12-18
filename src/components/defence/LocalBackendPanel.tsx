import { useState } from 'react';
import { Check, Copy, Play, RefreshCw, Server } from 'lucide-react';
import { copyTextToClipboard } from '../../utils/browserHelpers';
import { DEFAULT_BACKEND_URL, LocalBackendHealth } from '../../utils/localBridge';

interface LocalBackendPanelProps {
  backendUrl: string;
  onBackendUrlChange: (url: string) => void;
  backendToken: string;
  onBackendTokenChange: (token: string) => void;
  health: LocalBackendHealth | null;
  busyAction: 'idle' | 'check' | 'pull' | 'run';
  actionNote: { tone: 'idle' | 'ok' | 'warn'; text: string } | null;
  selectedTarget: string;
  onCheck: () => Promise<void>;
  onPull: () => Promise<void>;
  onRunRemote: () => Promise<void>;
}

const START_CMD = 'python DRACO10101/autonomous-cyber-lab/app.py';

export function LocalBackendPanel({
  backendUrl,
  onBackendUrlChange,
  backendToken,
  onBackendTokenChange,
  health,
  busyAction,
  actionNote,
  selectedTarget,
  onCheck,
  onPull,
  onRunRemote,
}: LocalBackendPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCmd = async () => {
    if (await copyTextToClipboard(START_CMD)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const isBusy = busyAction !== 'idle';

  return (
    <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#233029]">
        <div className="space-y-0.5 max-w-2xl">
          <h2 className="text-sm font-bold text-[#EEF4F0] flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Local Python Backend Bridge</span>
          </h2>
          <p className="text-xs text-[#9FB0A6]">
            Optional loopback link to your FastAPI + SQLite server. Browser storage stays your default offline store; pull records or run assessments on SQLite on demand.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyCmd()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy Start Command</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <label className="md:col-span-4 space-y-1 text-xs text-[#9FB0A6]">
          <span>Local server URL</span>
          <input
            type="text"
            value={backendUrl}
            onChange={(e) => onBackendUrlChange(e.target.value)}
            placeholder={DEFAULT_BACKEND_URL}
            className="w-full px-3 py-2 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
          />
        </label>

        <label className="md:col-span-4 space-y-1 text-xs text-[#9FB0A6]">
          <span>Optional local server token (memory only)</span>
          <input
            type="password"
            value={backendToken}
            onChange={(e) => onBackendTokenChange(e.target.value)}
            autoComplete="off"
            placeholder="Leave blank if DRACO_API_TOKEN is unset"
            className="w-full px-3 py-2 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] placeholder:text-[#6E8377] focus:outline-none focus:border-emerald-500"
          />
        </label>

        <div className="md:col-span-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onCheck()}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
          >
            {busyAction === 'check' ? 'Checking...' : 'Check Server'}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onPull()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{busyAction === 'pull' ? 'Pulling...' : 'Pull Snapshot'}</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onRunRemote()}
            title={`Run assessment for ${selectedTarget} on the local Python server`}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>{busyAction === 'run' ? 'Running...' : 'Run on Server'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p
          role="status"
          className={
            actionNote
              ? actionNote.tone === 'ok'
                ? 'text-emerald-300'
                : actionNote.tone === 'warn'
                  ? 'text-amber-300'
                  : 'text-[#9FB0A6]'
              : health?.ok
                ? 'text-emerald-300'
                : health
                  ? 'text-amber-300'
                  : 'text-[#9FB0A6]'
          }
        >
          {actionNote?.text ??
            health?.message ??
            'Not checked yet. Only loopback addresses (127.0.0.1 / localhost) are permitted; optional token stays in memory and is never stored.'}
        </p>
        {health?.ok && (
          <span className="font-mono text-[11px] text-[#9FB0A6] tabular-nums whitespace-nowrap">
            SQLite audit {health.auditEntries ?? 0} · llama.cpp{' '}
            {health.llmReachable ? 'online' : 'offline'}
          </span>
        )}
      </div>
    </section>
  );
}
