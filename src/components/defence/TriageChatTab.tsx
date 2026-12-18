import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { SAMPLE_LOGS } from '../../data/defenceDefaults';
import { AssessmentRun, SecurityFinding } from '../../types/defence';
import { copyTextToClipboard, downloadTextFile } from '../../utils/browserHelpers';
import {
  buildTriageExportFilename,
  buildTriageSessionJson,
  buildTriageSessionText,
  checkLocalBackend,
  checkLocalLlama,
  deleteSavedTriageSession,
  loadSavedTriageSessions,
  MAX_CHAT_MESSAGE_CHARS,
  MAX_LOG_CONTEXT_CHARS,
  MAX_SAVED_TRIAGE_SESSIONS,
  redactSensitiveText,
  SavedTriageSession,
  saveTriageSessionSnapshot,
  sendTriageChatMessage,
  TriageChatMessage,
  TriageRoute,
} from '../../utils/localBridge';

interface TriageChatTabProps {
  llamaUrl: string;
  llamaModel: string;
  backendUrl: string;
  backendToken: string;
  activeLogText: string;
  latestRun: AssessmentRun | null;
  latestFindings: SecurityFinding[];
}

const QUICK_PROMPTS = [
  'Prioritize the top risks here',
  'Explain the failed login events',
  'Review web probe and guard hits',
  'Draft a safe rollback checklist',
];

function nowTimeLabel(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function newSessionId(): string {
  return `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function TriageChatTab({
  llamaUrl,
  llamaModel,
  backendUrl,
  backendToken,
  activeLogText,
  latestRun,
  latestFindings,
}: TriageChatTabProps) {
  const [savedSessions, setSavedSessions] = useState<SavedTriageSession[]>(() =>
    loadSavedTriageSessions()
  );
  const [activeSessionId, setActiveSessionId] = useState<string>(() => newSessionId());
  const [route, setRoute] = useState<TriageRoute>('direct');
  const [logContext, setLogContext] = useState(() => activeLogText.slice(0, 12_000));
  const [attachAssessment, setAttachAssessment] = useState(true);
  const [messages, setMessages] = useState<TriageChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [statusNote, setStatusNote] = useState<{
    tone: 'idle' | 'ok' | 'warn';
    text: string;
  }>({
    tone: 'idle',
    text: 'Ready. Sends redacted context only; saves last 10 sessions locally with auto-redaction.',
  });
  const [checking, setChecking] = useState(false);
  const [exporting, setExporting] = useState<'json' | 'txt' | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const nextIdRef = useRef(1);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const redactionPreview = useMemo(
    () => redactSensitiveText(logContext, MAX_LOG_CONTEXT_CHARS),
    [logContext]
  );

  const handleCheckRoute = async () => {
    setChecking(true);
    try {
      if (route === 'direct') {
        const res = await checkLocalLlama(llamaUrl);
        setStatusNote({ tone: res.ok ? 'ok' : 'warn', text: res.message });
      } else {
        const res = await checkLocalBackend(backendUrl);
        if (!res.ok) {
          setStatusNote({ tone: 'warn', text: res.message });
        } else if (!res.llmEnabled) {
          setStatusNote({
            tone: 'warn',
            text: 'Python server is online, but ai_integration.enabled is false in config/settings.json.',
          });
        } else if (!res.llmReachable) {
          setStatusNote({
            tone: 'warn',
            text: 'Python server is online, but llama-server is currently offline. Offline rules remain active.',
          });
        } else {
          setStatusNote({
            tone: 'ok',
            text: `Ready via Python server -> llama.cpp (${res.llmModel || 'local-gguf'}).`,
          });
        }
      }
    } finally {
      setChecking(false);
    }
  };

  const handleSend = async (rawPrompt: string) => {
    const text = rawPrompt.trim();
    if (!text || sending) return;

    const userMsg: TriageChatMessage = {
      id: nextIdRef.current++,
      role: 'user',
      content: text.slice(0, MAX_CHAT_MESSAGE_CHARS),
      timestamp: nowTimeLabel(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft('');
    setSending(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await sendTriageChatMessage({
        route,
        llamaUrl,
        llamaModel,
        backendUrl,
        backendToken,
        history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        logContext,
        latestRun,
        latestFindings,
        attachAssessment,
        signal: controller.signal,
      });
      const assistantMsg: TriageChatMessage = {
        id: nextIdRef.current++,
        role: 'assistant',
        content: result.reply,
        source: result.source,
        model: result.model,
        timestamp: nowTimeLabel(),
      };
      const updatedHistory = [...nextHistory, assistantMsg];
      setMessages(updatedHistory);
      const firstUser = updatedHistory.find((m) => m.role === 'user')?.content ?? 'Triage session';
      const saved = saveTriageSessionSnapshot({
        id: activeSessionId,
        title: firstUser.slice(0, 56),
        route,
        modelLabel: result.model || llamaModel,
        logContext,
        attachAssessment,
        messages: updatedHistory,
      });
      setSavedSessions(saved.sessions);
      const redactTotal = Math.max(result.redactedCount, saved.redactedCount);
      const redactSuffix =
        redactTotal > 0
          ? ` Redacted ${redactTotal} secret-like value(s) before processing and saving.`
          : '';
      if (result.warning) {
        setStatusNote({ tone: 'warn', text: `${result.warning}${redactSuffix}` });
      } else {
        setStatusNote({
          tone: 'ok',
          text: `Answered locally via ${result.source === 'llama-backend' ? 'Python server' : 'llama.cpp'} (${result.model}).${redactSuffix}`,
        });
      }
    } catch (err) {
      if (controller.signal.aborted) {
        setStatusNote({ tone: 'idle', text: 'Stopped waiting for local response.' });
      } else {
        setStatusNote({
          tone: 'warn',
          text: err instanceof Error ? err.message : 'Unable to complete triage request.',
        });
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const handleNewSession = () => {
    abortRef.current?.abort();
    setActiveSessionId(newSessionId());
    setMessages([]);
    setDraft('');
    setStatusNote({ tone: 'idle', text: 'Started a new local triage session.' });
  };

  const handleSelectSession = (session: SavedTriageSession) => {
    abortRef.current?.abort();
    setActiveSessionId(session.id);
    setRoute(session.route);
    setLogContext(session.logContext);
    setAttachAssessment(session.attachAssessment);
    setMessages(session.messages);
    const maxId = session.messages.reduce((acc, m) => Math.max(acc, m.id), 0);
    nextIdRef.current = maxId + 1;
    setStatusNote({
      tone: 'idle',
      text: `Loaded saved session "${session.title}" (${session.messages.length} message(s)).`,
    });
  };

  const handleDeleteSession = (id: string) => {
    const next = deleteSavedTriageSession(id);
    setSavedSessions(next);
    if (id === activeSessionId) {
      setActiveSessionId(newSessionId());
      setMessages([]);
    }
    setStatusNote({ tone: 'idle', text: 'Removed saved session from browser storage.' });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend(draft);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend(draft);
    }
  };

  const handleCopy = async (id: number, content: string) => {
    if (await copyTextToClipboard(content)) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  const activeEndpoint = route === 'direct' ? llamaUrl : backendUrl;
  const canExport =
    messages.length > 0 || Boolean(logContext.trim()) || Boolean(attachAssessment && latestRun);

  const handleExport = async (format: 'json' | 'txt') => {
    if (!canExport || exporting) return;
    setExporting(format);
    try {
      const target = attachAssessment && latestRun ? latestRun.target : undefined;
      const params = {
        exportKind: 'triage_chat' as const,
        route,
        endpointUrl: activeEndpoint,
        modelLabel: llamaModel,
        messages,
        logContext,
        attachAssessment,
        latestRun,
        latestFindings,
      };
      const filename = buildTriageExportFilename('triage-chat', format, target);
      if (format === 'json') {
        const result = await buildTriageSessionJson(params);
        downloadTextFile(filename, result.content, 'application/json;charset=utf-8');
        const redactSuffix =
          result.redactedCount > 0
            ? ` Redacted ${result.redactedCount} secret-like value(s).`
            : '';
        setStatusNote({ tone: 'ok', text: `Exported ${filename}.${redactSuffix}` });
      } else {
        const result = buildTriageSessionText(params);
        downloadTextFile(filename, result.content, 'text/plain;charset=utf-8');
        const redactSuffix =
          result.redactedCount > 0
            ? ` Redacted ${result.redactedCount} secret-like value(s).`
            : '';
        setStatusNote({ tone: 'ok', text: `Exported ${filename}.${redactSuffix}` });
      }
    } catch (err) {
      setStatusNote({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Unable to export triage session.',
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <section className="lg:col-span-4 bg-[#121815] border border-[#233029] rounded-xl p-5 flex flex-col gap-4">
        <div className="pb-3 border-b border-[#233029] space-y-1">
          <h2 className="text-sm font-bold text-[#EEF4F0]">Triage Context &amp; Route</h2>
          <p className="text-xs text-[#9FB0A6]">
            Strictly local-only. Credentials and keys are redacted automatically before sending.
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-[#9FB0A6]">Connection path</div>
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg"
            role="radiogroup"
            aria-label="Local triage connection route"
          >
            {[
              { id: 'direct' as const, label: 'Direct llama.cpp' },
              { id: 'backend' as const, label: 'Python Server' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={route === opt.id}
                onClick={() => setRoute(opt.id)}
                className={`px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                  route === opt.id
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[#9FB0A6] truncate">{activeEndpoint}</span>
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleCheckRoute()}
              className="px-2.5 py-1 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              {checking ? 'Checking...' : 'Check'}
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[#233029] space-y-2 flex-1 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="triage-log-input" className="text-xs font-medium text-[#9FB0A6]">
              Log or config excerpt
            </label>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setLogContext(activeLogText.slice(0, 12_000))}
                className="text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                Load active
              </button>
              <span className="text-[#6E8377]" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLogContext(SAMPLE_LOGS.sshAndGuard.text)}
                className="text-[#9FB0A6] hover:text-[#EEF4F0] hover:underline whitespace-nowrap cursor-pointer"
              >
                Sample
              </button>
              <span className="text-[#6E8377]" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLogContext('')}
                className="text-[#9FB0A6] hover:text-[#EEF4F0] hover:underline whitespace-nowrap cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <textarea
            id="triage-log-input"
            value={logContext}
            onChange={(e) => setLogContext(e.target.value)}
            maxLength={12_000}
            rows={8}
            placeholder="Paste SSH, Nginx, PowerShell, or Draco Guard JSON log lines..."
            className="w-full flex-1 min-h-40 px-3 py-2 font-mono text-[11px] leading-relaxed bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg text-[#EEF4F0] placeholder:text-[#6E8377] focus:outline-none resize-y"
          />

          <div className="text-[11px] text-[#9FB0A6] flex flex-wrap items-center justify-between gap-1 tabular-nums">
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {redactionPreview.redactedCount > 0
                  ? `${redactionPreview.redactedCount} secret(s) will be redacted`
                  : 'Auto-redaction active'}
              </span>
            </span>
            <span className="font-mono text-[#6E8377]">
              {Math.min(logContext.length, MAX_LOG_CONTEXT_CHARS).toLocaleString()} / {MAX_LOG_CONTEXT_CHARS.toLocaleString()}
              {redactionPreview.truncated ? ' (capped)' : ''}
            </span>
          </div>
        </div>

        <label className="pt-3 border-t border-[#233029] flex items-start gap-2 text-xs text-[#C4D3CA] cursor-pointer">
          <input
            type="checkbox"
            checked={attachAssessment}
            onChange={(e) => setAttachAssessment(e.target.checked)}
            className="mt-0.5 accent-emerald-600"
          />
          <span className="leading-snug">
            Include latest assessment summary
            <span className="block text-[11px] text-[#6E8377] font-mono tabular-nums mt-0.5">
              {latestRun
                ? `${latestRun.target} · ${latestRun.riskScore}/100 · ${latestFindings.length} finding(s)`
                : 'No assessment run yet'}
            </span>
          </span>
        </label>

        <div className="pt-3 border-t border-[#233029] space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#9FB0A6]">
              Saved sessions{' '}
              <span className="font-mono text-[#6E8377] tabular-nums">
                ({savedSessions.length}/{MAX_SAVED_TRIAGE_SESSIONS})
              </span>
            </span>
            <button
              type="button"
              onClick={handleNewSession}
              className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>New</span>
            </button>
          </div>
          {savedSessions.length === 0 ? (
            <p className="text-[11px] text-[#6E8377]">
              Chats auto-save locally (redacted) after each reply.
            </p>
          ) : (
            <ul className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
              {savedSessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <li
                    key={session.id}
                    className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] ${
                      isActive
                        ? 'bg-[#18201B] border-emerald-500/40 text-[#EEF4F0]'
                        : 'bg-[#0B0F0D] border-[#233029] text-[#C4D3CA] hover:border-[#35483D]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSession(session)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <span className="block truncate font-medium">{session.title}</span>
                      <span className="block text-[10px] font-mono text-[#6E8377] tabular-nums">
                        {session.messages.length} msg · {session.updatedAt.slice(5, 16).replace('T', ' ')}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete saved session ${session.title}`}
                      onClick={() => handleDeleteSession(session.id)}
                      className="p-1 text-[#6E8377] hover:text-red-400 shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="lg:col-span-8 bg-[#121815] border border-[#233029] rounded-xl p-5 flex flex-col gap-4 min-h-[480px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#233029]">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#EEF4F0] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Interactive Local Log Triage</span>
            </h2>
            <p className="text-xs text-[#9FB0A6]">
              Defensive guidance only — every system change still requires human approval.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canExport || exporting !== null}
              onClick={() => void handleExport('json')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{exporting === 'json' ? 'Exporting...' : 'Export JSON'}</span>
            </button>
            <button
              type="button"
              disabled={!canExport || exporting !== null}
              onClick={() => void handleExport('txt')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{exporting === 'txt' ? 'Exporting...' : 'Export TXT'}</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  setMessages([]);
                  setStatusNote({ tone: 'idle', text: 'Conversation cleared.' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] hover:text-[#EEF4F0] rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Chat</span>
              </button>
            )}
          </div>
        </div>

        <div
          ref={scrollRef}
          role="log"
          aria-live="polite"
          className="flex-1 min-h-[260px] max-h-[460px] overflow-y-auto space-y-4 pr-1"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-start justify-center gap-3 py-8 text-xs text-[#9FB0A6]">
              <p className="text-sm font-medium text-[#EEF4F0]">
                Ask about your pasted logs or latest assessment.
              </p>
              <p className="max-w-lg leading-relaxed">
                Runs against your free local <code className="font-mono text-[#EEF4F0]">llama-server</code> (directly or via the Python server on loopback). If it is stopped, answers use deterministic Core v1.0 rules offline.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="px-3 py-1.5 text-xs text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/50 hover:text-[#EEF4F0] rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`py-3 px-4 rounded-lg text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#18201B] text-[#EEF4F0] ml-6 sm:ml-12'
                    : 'bg-[#0B0F0D] border border-[#233029] text-[#D1DCD5] mr-2 sm:mr-8'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9FB0A6] mb-1.5">
                  <span className="font-mono">
                    {msg.role === 'user'
                      ? 'You'
                      : msg.source === 'offline-rules'
                        ? 'Offline rules'
                        : `${msg.source === 'llama-backend' ? 'Python server' : 'llama.cpp'} · ${msg.model}`}
                    {' · '}
                    <span className="tabular-nums">{msg.timestamp}</span>
                  </span>
                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="whitespace-pre-wrap break-words">{msg.content}</div>
              </div>
            ))
          )}
          {sending && (
            <div className="py-3 px-4 rounded-lg bg-[#0B0F0D] border border-[#233029] text-xs text-[#9FB0A6] mr-8">
              Waiting for local response...
            </div>
          )}
        </div>

        <p
          role="status"
          className={`text-xs leading-relaxed ${
            statusNote.tone === 'ok'
              ? 'text-emerald-300'
              : statusNote.tone === 'warn'
                ? 'text-amber-300'
                : 'text-[#9FB0A6]'
          }`}
        >
          {statusNote.text}
        </p>

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={MAX_CHAT_MESSAGE_CHARS}
            rows={2}
            placeholder="Ask a triage question (Enter to send, Shift+Enter for new line)..."
            aria-label="Log triage chat question"
            className="flex-1 px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg text-[#EEF4F0] placeholder:text-[#6E8377] focus:outline-none resize-none"
          />
          {sending ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-amber-400/50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!draft.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Send</span>
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
