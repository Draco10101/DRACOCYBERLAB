import type {
  AssistantConnectionState,
  DiagnosticsInput,
  DiagnosticsSummary,
  PageCopyDraft,
  QuoteInput,
  QuoteLineItem,
  RocksApiResult,
  RocksPageKey,
  RocksTask,
  TriageRecommendation,
  TriageResult,
} from '../types/rocks';
import {
  buildOfflineDiagnostics,
  buildOfflinePageCopy,
  buildOfflineQuote,
  buildOfflineTriage,
} from './rocksOffline';

const CLIENT_TIMEOUT_MS = 12_500;

interface ProxyStatusResponse {
  ok: boolean;
  configured: boolean;
  model?: string;
  message?: string;
}

export async function checkRocksAssistantStatus(): Promise<{
  state: AssistantConnectionState;
  message: string;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      state: 'offline',
      message: 'Browser is offline. Local fallback drafts are ready.',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6_000);
  try {
    const res = await fetch('/api/rocks/status', {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return {
        state: 'error',
        message: 'Assistant proxy unreachable. Local fallback drafts remain active.',
      };
    }
    const payload = (await res.json()) as ProxyStatusResponse;
    if (payload.configured) {
      return {
        state: 'online',
        message: 'Gemini online via server proxy (Settings > Secrets).',
      };
    }
    return {
      state: 'unconfigured',
      message: 'Gemini API key not set in Settings > Secrets. Using local fallback.',
    };
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    return {
      state: aborted ? 'timed_out' : 'offline',
      message: aborted
        ? 'Connection check timed out. Local fallback active.'
        : 'Server unreachable. Local fallback active.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

function classifyFailure(status: number, code?: string, serverMessage?: string): {
  state: AssistantConnectionState;
  notice: string;
} {
  if (status === 429 || code === 'RATE_LIMITED') {
    return {
      state: 'rate_limited',
      notice: `${serverMessage || 'Gemini rate limit reached.'} Showing local offline fallback.`,
    };
  }
  if (status === 503 && code === 'API_KEY_MISSING') {
    return {
      state: 'unconfigured',
      notice: `${serverMessage || 'Gemini API key is not configured.'} Showing local offline fallback.`,
    };
  }
  if (status === 400 || status === 401 || status === 403) {
    return {
      state: 'error',
      notice: `${serverMessage || 'Gemini rejected the request.'} Showing local offline fallback.`,
    };
  }
  if (status === 504 || code === 'TIMEOUT') {
    return {
      state: 'timed_out',
      notice: `${serverMessage || 'Gemini request timed out (12s).'} Showing local offline fallback.`,
    };
  }
  return {
    state: 'error',
    notice: `${serverMessage || 'Gemini service temporarily unavailable.'} Showing local offline fallback.`,
  };
}

async function postRocksJson<T>(
  endpoint: string,
  body: unknown
): Promise<
  | { ok: true; result: T }
  | { ok: false; state: AssistantConnectionState; notice: string }
> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      state: 'offline',
      notice: 'Offline mode detected. Showing local offline fallback.',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const json = (await res.json().catch(() => null)) as
      | { result?: T; error?: string; message?: string }
      | null;

    if (!res.ok) {
      const classified = classifyFailure(res.status, json?.error, json?.message);
      return { ok: false, ...classified };
    }
    if (!json || !json.result) {
      return {
        ok: false,
        state: 'error',
        notice: 'Unexpected server response format. Showing local offline fallback.',
      };
    }
    return { ok: true, result: json.result };
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      state: aborted ? 'timed_out' : 'offline',
      notice: aborted
        ? 'Gemini request timed out after 12 seconds. Showing local offline fallback.'
        : 'Unable to reach Gemini proxy. Showing local offline fallback.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function requestTaskTriage(
  tasks: RocksTask[],
  focusNote: string
): Promise<RocksApiResult<TriageResult>> {
  const response = await postRocksJson<{
    summary?: string;
    recommendedOrder?: TriageRecommendation[];
    criticalPath?: string[];
  }>('/api/rocks/triage', {
    focusNote,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      phase: t.phase,
      status: t.status,
      description: t.description,
    })),
  });

  if (response.ok && Array.isArray(response.result.recommendedOrder)) {
    return {
      source: 'gemini',
      statusState: 'online',
      data: {
        summary: String(response.result.summary ?? ''),
        recommendedOrder: response.result.recommendedOrder,
        criticalPath: Array.isArray(response.result.criticalPath)
          ? response.result.criticalPath.map(String)
          : [],
        source: 'gemini',
        generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      },
    };
  }

  const notice = response.ok
    ? 'Gemini returned an incomplete triage list. Showing local offline fallback.'
    : response.notice;
  const statusState = response.ok ? 'error' : response.state;

  return {
    source: 'fallback',
    statusState,
    notice,
    data: buildOfflineTriage(tasks, focusNote, notice),
  };
}

export async function requestDiagnosticsSummary(
  input: DiagnosticsInput
): Promise<RocksApiResult<DiagnosticsSummary>> {
  const response = await postRocksJson<DiagnosticsSummary>(
    '/api/rocks/diagnostics',
    input
  );

  if (
    response.ok &&
    response.result.rootCauseSummary &&
    Array.isArray(response.result.repairSteps)
  ) {
    return {
      source: 'gemini',
      statusState: 'online',
      data: {
        rootCauseSummary: String(response.result.rootCauseSummary),
        severity: response.result.severity || 'Medium',
        estimatedTurnaround: String(response.result.estimatedTurnaround || '1 business day'),
        repairSteps: response.result.repairSteps.map(String),
        clientExplanation: String(response.result.clientExplanation || ''),
        hardeningRecommendation: String(response.result.hardeningRecommendation || ''),
      },
    };
  }

  const notice = response.ok
    ? 'Gemini returned an incomplete diagnostics payload. Showing local offline fallback.'
    : response.notice;
  return {
    source: 'fallback',
    statusState: response.ok ? 'error' : response.state,
    notice,
    data: buildOfflineDiagnostics(input),
  };
}

export async function requestClientQuote(input: QuoteInput): Promise<
  RocksApiResult<{
    headline: string;
    turnaround: string;
    lineItems: QuoteLineItem[];
    assumptions: string[];
    exclusions: string[];
    clientMessage: string;
  }>
> {
  const response = await postRocksJson<{
    headline?: string;
    turnaround?: string;
    lineItems?: Array<{ label?: string; quantity?: number; unitPrice?: number }>;
    assumptions?: string[];
    exclusions?: string[];
    clientMessage?: string;
  }>('/api/rocks/quote', input);

  if (
    response.ok &&
    Array.isArray(response.result.lineItems) &&
    response.result.lineItems.length > 0
  ) {
    const stamp = Date.now();
    const lineItems: QuoteLineItem[] = response.result.lineItems.map((item, idx) => ({
      id: `li-${stamp}-${idx}`,
      label: String(item.label || 'Service item'),
      quantity:
        typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0
          ? item.quantity
          : 1,
      unitPrice:
        typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) && item.unitPrice >= 0
          ? item.unitPrice
          : 0,
    }));

    return {
      source: 'gemini',
      statusState: 'online',
      data: {
        headline: String(response.result.headline || `${input.serviceType} Quote`),
        turnaround: String(response.result.turnaround || '4–7 business days'),
        lineItems,
        assumptions: Array.isArray(response.result.assumptions)
          ? response.result.assumptions.map(String)
          : [],
        exclusions: Array.isArray(response.result.exclusions)
          ? response.result.exclusions.map(String)
          : [],
        clientMessage: String(response.result.clientMessage || ''),
      },
    };
  }

  const notice = response.ok
    ? 'Gemini returned an incomplete quote draft. Showing local offline fallback.'
    : response.notice;
  return {
    source: 'fallback',
    statusState: response.ok ? 'error' : response.state,
    notice,
    data: buildOfflineQuote(input),
  };
}

export async function requestPageCopy(params: {
  page: RocksPageKey;
  tone: string;
  audience: string;
  notes: string;
}): Promise<
  RocksApiResult<
    Pick<
      PageCopyDraft,
      'headline' | 'subheadline' | 'sections' | 'primaryCta' | 'metaDescription'
    >
  >
> {
  const response = await postRocksJson<{
    headline?: string;
    subheadline?: string;
    sections?: Array<{ heading?: string; body?: string }>;
    primaryCta?: string;
    metaDescription?: string;
  }>('/api/rocks/page-copy', params);

  if (
    response.ok &&
    response.result.headline &&
    Array.isArray(response.result.sections)
  ) {
    return {
      source: 'gemini',
      statusState: 'online',
      data: {
        headline: String(response.result.headline),
        subheadline: String(response.result.subheadline || ''),
        sections: response.result.sections.map((s) => ({
          heading: String(s.heading || 'Section'),
          body: String(s.body || ''),
        })),
        primaryCta: String(response.result.primaryCta || 'Get in Touch'),
        metaDescription: String(response.result.metaDescription || ''),
      },
    };
  }

  const notice = response.ok
    ? 'Gemini returned incomplete page copy. Showing local offline fallback.'
    : response.notice;
  return {
    source: 'fallback',
    statusState: response.ok ? 'error' : response.state,
    notice,
    data: buildOfflinePageCopy(params.page, params.tone, params.audience),
  };
}
