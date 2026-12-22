import { GoogleGenAI } from '@google/genai';

const GEMINI_MODEL = 'gemini-helium';
const REQUEST_TIMEOUT_MS = 12_000;

export const ALLOWED_PHASES = [
  'Planning & Content',
  'Infrastructure & Domain',
  'Design & Development',
  'Security & QA',
  'Launch',
] as const;

export const ALLOWED_TASK_STATUSES = [
  'Pending',
  'In Progress',
  'Blocked',
  'Done',
] as const;

export const ALLOWED_PRIORITIES = [
  'Low',
  'Medium',
  'High',
  'Critical',
] as const;

export const ALLOWED_PAGES = [
  'Home',
  'Services',
  'About',
  'Contact',
  'Security/DRACO10101',
] as const;

export const ALLOWED_CURRENCIES = ['ZAR', 'USD'] as const;

export type ApiErrorCode =
  | 'API_KEY_MISSING'
  | 'API_KEY_INVALID'
  | 'PERMISSION_DENIED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'VALIDATION_ERROR'
  | 'BAD_MODEL_OUTPUT'
  | 'UPSTREAM_ERROR';

export class ProxyError extends Error {
  status: number;
  code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ProxyError';
    this.status = status;
    this.code = code;
  }
}

export function isGeminiConfigured(): boolean {
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  return key.length > 0 && key !== 'MY_GEMINI_API_KEY';
}

function getClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ProxyError(
      503,
      'API_KEY_MISSING',
      'Gemini API key is not configured. Check Settings > Secrets to enable online drafts.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function cleanText(value: unknown, maxLen: number, fieldName: string, required = false): string {
  if (value === undefined || value === null) {
    if (required) {
      throw new ProxyError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
    }
    return '';
  }
  if (typeof value !== 'string') {
    throw new ProxyError(400, 'VALIDATION_ERROR', `${fieldName} must be text.`);
  }
  const trimmed = value.trim();
  if (required && trimmed.length === 0) {
    throw new ProxyError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  if (trimmed.length > maxLen) {
    throw new ProxyError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be ${maxLen} characters or fewer.`
    );
  }
  return trimmed;
}

function cleanEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
  fieldName: string
): T {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ProxyError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}.`);
  }
  return value as T;
}

function cleanNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
  fieldName: string
): number {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ProxyError(400, 'VALIDATION_ERROR', `${fieldName} must be a valid number.`);
  }
  if (value < min || value > max) {
    throw new ProxyError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be between ${min} and ${max}.`
    );
  }
  return value;
}

function mapGeminiError(err: unknown): ProxyError {
  if (err instanceof ProxyError) return err;

  const maybeErr = err as {
    status?: number;
    code?: number | string;
    message?: string;
    name?: string;
  };

  if (maybeErr?.name === 'AbortError') {
    return new ProxyError(
      504,
      'TIMEOUT',
      'Gemini request timed out after 12 seconds.'
    );
  }

  const rawMsg = String(maybeErr?.message ?? 'Unknown upstream error');
  const lower = rawMsg.toLowerCase();
  const status = typeof maybeErr?.status === 'number' ? maybeErr.status : 0;

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('rate limit') || lower.includes('quota')) {
    return new ProxyError(
      429,
      'RATE_LIMITED',
      'Gemini rate limit or quota reached. Check Settings > Secrets or retry shortly.'
    );
  }
  if (status === 401 || status === 403 || lower.includes('permission_denied')) {
    return new ProxyError(
      403,
      'PERMISSION_DENIED',
      'Gemini API access was denied. Verify the key in Settings > Secrets.'
    );
  }
  if (status === 400 && (lower.includes('api_key_invalid') || lower.includes('api key'))) {
    return new ProxyError(
      400,
      'API_KEY_INVALID',
      'Gemini API key was rejected. Verify the key in Settings > Secrets.'
    );
  }
  if (status === 504 || lower.includes('timeout') || lower.includes('deadline')) {
    return new ProxyError(
      504,
      'TIMEOUT',
      'Gemini request timed out after 12 seconds.'
    );
  }
  return new ProxyError(
    502,
    'UPSTREAM_ERROR',
    'Gemini service is temporarily unavailable.'
  );
}

async function runStructuredJson<T>(
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>
): Promise<T> {
  const ai = getClient();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new ProxyError(
          504,
          'TIMEOUT',
          'Gemini request timed out after 12 seconds.'
        )
      );
    }, REQUEST_TIMEOUT_MS);
  });

  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      }),
      timeoutPromise,
    ]);

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new ProxyError(
        502,
        'BAD_MODEL_OUTPUT',
        'Gemini returned an empty response.'
      );
    }

    try {
      return JSON.parse(rawText) as T;
    } catch {
      throw new ProxyError(
        502,
        'BAD_MODEL_OUTPUT',
        'Gemini returned malformed structured JSON.'
      );
    }
  } catch (err) {
    throw mapGeminiError(err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateTaskTriage(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  const payload = body as Record<string, unknown>;
  const focusNote = cleanText(payload.focusNote, 400, 'Focus note');
  const rawTasks = payload.tasks;

  if (!Array.isArray(rawTasks) || rawTasks.length === 0 || rawTasks.length > 30) {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'Provide between 1 and 30 tasks.');
  }

  const tasks = rawTasks.map((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      throw new ProxyError(400, 'VALIDATION_ERROR', `Task #${idx + 1} is invalid.`);
    }
    const item = entry as Record<string, unknown>;
    return {
      id: cleanText(item.id, 64, `Task #${idx + 1} id`, true),
      title: cleanText(item.title, 160, `Task #${idx + 1} title`, true),
      phase: cleanEnum(item.phase, ALLOWED_PHASES, 'Planning & Content', `Task #${idx + 1} phase`),
      status: cleanEnum(item.status, ALLOWED_TASK_STATUSES, 'Pending', `Task #${idx + 1} status`),
      description: cleanText(item.description, 400, `Task #${idx + 1} description`),
    };
  });

  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string', description: 'Short plain-language launch triage summary.' },
      recommendedOrder: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            taskId: { type: 'string' },
            rank: { type: 'integer' },
            priority: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] },
            effortEstimate: { type: 'string', description: 'Concise estimate e.g. 2h, 4h, 1d.' },
            quickWin: { type: 'boolean' },
            blockerNote: { type: 'string' },
            nextAction: { type: 'string' },
          },
          required: ['taskId', 'rank', 'priority', 'effortEstimate', 'quickWin', 'blockerNote', 'nextAction'],
        },
      },
      criticalPath: {
        type: 'array',
        items: { type: 'string' },
        description: '3 to 5 concise critical-path milestones.',
      },
    },
    required: ['summary', 'recommendedOrder', 'criticalPath'],
  };

  const result = await runStructuredJson<Record<string, unknown>>(
    'You are a pragmatic launch coordinator for Rocks Computers, a small cybersecurity and web design business. Triage tasks accurately, respect real task IDs verbatim, keep notes concise, and return strictly valid JSON matching the schema.',
    JSON.stringify({ project: 'Rocks Computers Website', focusNote, tasks }),
    schema
  );

  return { model: GEMINI_MODEL, result };
}

export async function generateDiagnosticsSummary(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  const payload = body as Record<string, unknown>;
  const deviceLabel = cleanText(payload.deviceLabel, 120, 'Device / client label', true);
  const machineType = cleanText(payload.machineType, 80, 'Machine type');
  const os = cleanText(payload.os, 80, 'Operating system');
  const symptoms = cleanText(payload.symptoms, 1800, 'Symptoms', true);
  const observations = cleanText(payload.observations, 1800, 'Scan observations');

  const schema = {
    type: 'object',
    properties: {
      rootCauseSummary: { type: 'string' },
      severity: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] },
      estimatedTurnaround: { type: 'string' },
      repairSteps: { type: 'array', items: { type: 'string' } },
      clientExplanation: { type: 'string' },
      hardeningRecommendation: { type: 'string' },
    },
    required: [
      'rootCauseSummary',
      'severity',
      'estimatedTurnaround',
      'repairSteps',
      'clientExplanation',
      'hardeningRecommendation',
    ],
  };

  const result = await runStructuredJson<Record<string, unknown>>(
    'You are a practical PC repair and defensive cybersecurity technician at Rocks Computers. Produce calm, jargon-light diagnostics summaries safe to share with clients, actionable step-by-step repair checks, and one sensible hardening tip. Return strictly valid JSON.',
    JSON.stringify({ deviceLabel, machineType, os, symptoms, observations }),
    schema
  );

  return { model: GEMINI_MODEL, result };
}

export async function generateClientQuote(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  const payload = body as Record<string, unknown>;
  const clientName = cleanText(payload.clientName, 120, 'Client name', true);
  const serviceType = cleanText(payload.serviceType, 120, 'Service type', true);
  const scopeNotes = cleanText(payload.scopeNotes, 1500, 'Scope notes', true);
  const partsNotes = cleanText(payload.partsNotes, 800, 'Parts / hosting notes');
  const currency = cleanEnum(payload.currency, ALLOWED_CURRENCIES, 'ZAR', 'currency');
  const urgency = cleanEnum(payload.urgency, ['Standard', 'Priority', 'Urgent'] as const, 'Standard', 'urgency');
  const laborHours = cleanNumber(payload.laborHours, 0.5, 500, 4, 'Labor hours');
  const warrantyIncluded = Boolean(payload.warrantyIncluded);

  const schema = {
    type: 'object',
    properties: {
      headline: { type: 'string' },
      turnaround: { type: 'string' },
      lineItems: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            quantity: { type: 'number' },
            unitPrice: { type: 'number' },
          },
          required: ['label', 'quantity', 'unitPrice'],
        },
      },
      assumptions: { type: 'array', items: { type: 'string' } },
      exclusions: { type: 'array', items: { type: 'string' } },
      clientMessage: { type: 'string' },
    },
    required: ['headline', 'turnaround', 'lineItems', 'assumptions', 'exclusions', 'clientMessage'],
  };

  const result = await runStructuredJson<Record<string, unknown>>(
    `You draft fair, realistic small-business quotes for Rocks Computers (web design, PC maintenance, and defensive cybersecurity). Currency is ${currency}. Use realistic numeric unit prices (no currency symbols inside numbers), concise line items, clear assumptions/exclusions, and a polite ready-to-send client message. Return strictly valid JSON.`,
    JSON.stringify({
      clientName,
      serviceType,
      scopeNotes,
      partsNotes,
      currency,
      urgency,
      laborHours,
      warrantyIncluded,
    }),
    schema
  );

  return { model: GEMINI_MODEL, result };
}

export async function generatePageCopy(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  const payload = body as Record<string, unknown>;
  const page = cleanEnum(payload.page, ALLOWED_PAGES, 'Home', 'page');
  const tone = cleanText(payload.tone, 120, 'Tone');
  const audience = cleanText(payload.audience, 240, 'Audience');
  const notes = cleanText(payload.notes, 1000, 'Notes');

  const schema = {
    type: 'object',
    properties: {
      headline: { type: 'string' },
      subheadline: { type: 'string' },
      sections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            heading: { type: 'string' },
            body: { type: 'string' },
          },
          required: ['heading', 'body'],
        },
      },
      primaryCta: { type: 'string' },
      metaDescription: { type: 'string' },
    },
    required: ['headline', 'subheadline', 'sections', 'primaryCta', 'metaDescription'],
  };

  const result = await runStructuredJson<Record<string, unknown>>(
    'You write clear, trustworthy, conversion-focused website copy for Rocks Computers (web design, IT support, and defensive cybersecurity featuring DRACO10101 lab standards). Keep claims grounded, concise, and free of buzzword fluff. Write 3 to 4 structured sections and a crisp meta description under 160 characters. Return strictly valid JSON.',
    JSON.stringify({ page, tone: tone || 'Direct, practical, trustworthy', audience, notes }),
    schema
  );

  return { model: GEMINI_MODEL, result };
}
