import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { ASSISTANT_STARTER_PROMPTS } from '../../data/cyberlabDefaults';
import type { AssistantMessage } from '../../types/cyberlab';
import { ConfirmModal } from './ConfirmModal';
import { SafeMarkdown } from './SafeMarkdown';

interface AssistantSectionProps {
  messages: AssistantMessage[];
  onAddMessage: (role: 'user' | 'assistant', content: string) => void;
  onClearChat: () => void;
}

interface LabStatusResponse {
  configured?: boolean;
  model?: string;
}

const MAX_HISTORY_FOR_API = 20;
const MAX_PROMPT_CHARS = 3000;

export const AssistantSection: React.FC<AssistantSectionProps> = ({
  messages,
  onAddMessage,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/lab/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LabStatusResponse | null) => {
        if (active && data && typeof data.configured === 'boolean') {
          setConfigured(data.configured);
        }
      })
      .catch(() => {
        if (active) setConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setError('Enter a question or topic before sending.');
      return;
    }
    if (trimmed.length > MAX_PROMPT_CHARS) {
      setError(`Messages must be ${MAX_PROMPT_CHARS} characters or fewer.`);
      return;
    }
    if (loading) return;

    setError('');
    setInput('');
    onAddMessage('user', trimmed);
    setLoading(true);

    const history = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: trimmed },
    ].slice(-MAX_HISTORY_FOR_API);

    try {
      const response = await fetch('/api/lab/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      });

      const payload = (await response.json().catch(() => null)) as {
        reply?: string;
        message?: string;
        error?: string | { message?: string };
      } | null;

      if (!response.ok) {
        const nestedMessage =
          typeof payload?.error === 'object' && payload.error !== null
            ? payload.error.message
            : undefined;
        const msg =
          payload?.message ||
          nestedMessage ||
          `Assistant request failed (HTTP ${response.status}).`;
        setError(msg);
        return;
      }

      if (!payload?.reply || typeof payload.reply !== 'string') {
        setError('Assistant returned an empty response. Please try again.');
        return;
      }

      onAddMessage('assistant', payload.reply);
    } catch {
      setError('Could not reach the assistant server route. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  return (
    <div className="flex h-full min-h-[calc(100vh-11rem)] flex-col space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#eef4f0]">
            Defensive Study Assistant
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Powered by the Gemini API on the server for concepts, lab planning, study notes, and documentation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          disabled={messages.length === 0 || loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#233029] bg-[#18201b] px-4 py-2 text-sm font-medium text-[#c4d3ca] transition hover:border-rose-500/40 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Clear chat
        </button>
      </div>

      {/* Authorized scope warning banner */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-100"
      >
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-amber-200">Authorized scope only:</strong>{' '}
          Stay strictly within systems you own or have written permission to study. This assistant explains defensive security concepts, lab planning, study notes, and documentation, and refuses requests for attacking, exploiting, or unauthorized access.
        </p>
      </div>

      {configured === false && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Gemini API key is not configured in the environment. Check{' '}
            <strong className="font-semibold">Settings &gt; Secrets</strong> to enable replies.
          </span>
        </div>
      )}

      {/* Chat container */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-[#233029] bg-[#121815]">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#eef4f0]">
                Start a defensive study conversation
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#9fb0a6]">
                Ask about security fundamentals, isolated lab planning, log analysis checklists, or documentation templates.
              </p>
              <div className="mt-5 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
                {ASSISTANT_STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-lg border border-[#233029] bg-[#18201b] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[#c4d3ca] transition hover:border-emerald-500/40 hover:text-[#eef4f0] disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                      isUser
                        ? 'border border-emerald-500/30 bg-emerald-500/15 text-[#eef4f0]'
                        : 'border border-[#233029] bg-[#18201b] text-[#c4d3ca]'
                    }`}
                  >
                    <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-[#6e8377]">
                      {isUser ? 'You' : 'Assistant'} &middot; {msg.timestamp}
                    </p>
                    {isUser ? (
                      <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                    ) : (
                      <SafeMarkdown content={msg.content} />
                    )}
                  </div>
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#233029] bg-[#18201b] px-4 py-3 text-sm text-[#9fb0a6]">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" />
                Drafting defensive response...
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {error && (
          <div
            role="alert"
            className="mx-4 mb-3 flex items-start justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="shrink-0 text-xs font-medium underline underline-offset-2 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="border-t border-[#233029] bg-[#151d19] p-3 sm:p-4"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="assistant-prompt" className="sr-only">
                Ask the defensive study assistant
              </label>
              <textarea
                id="assistant-prompt"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={MAX_PROMPT_CHARS}
                disabled={loading}
                placeholder="Ask a defensive security question, request a study plan, or draft lab documentation..."
                className="w-full resize-none rounded-lg border border-[#233029] bg-[#121815] px-3.5 py-2.5 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60 disabled:opacity-60"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Send
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#6e8377]">
            <span>Press Enter to send, Shift+Enter for a new line.</span>
            <span className="tabular-nums">
              {input.length}/{MAX_PROMPT_CHARS}
            </span>
          </div>
        </form>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear chat history?"
        description="All messages in the Assistant panel will be cleared for this session."
        confirmLabel="Clear chat"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          onClearChat();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
};
