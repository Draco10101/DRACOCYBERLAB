import { GoogleGenAI } from '@google/genai';
import { ProxyError, isGeminiConfigured } from './rocksGemini.ts';

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 3_000;

export const LAB_ASSISTANT_SYSTEM_INSTRUCTION =
  'You are the defensive cybersecurity study assistant inside the DRACO10101 Cyber Lab Dashboard. Explain defensive security concepts, help with lab planning, study notes, and documentation in clear, practical, beginner-friendly language. Refuse any request for attacking, exploiting, bypassing security, or accessing systems without explicit authorization, and calmly redirect the user toward safe, authorized, defensive alternatives.';

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

function getClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ProxyError(
      503,
      'API_KEY_MISSING',
      'Gemini API key is not configured. Check Settings > Secrets to enable the Assistant.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function validateMessages(raw: unknown): IncomingMessage[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'Provide at least one message.');
  }
  if (raw.length > MAX_MESSAGES) {
    throw new ProxyError(
      400,
      'VALIDATION_ERROR',
      `Conversation history is capped at ${MAX_MESSAGES} messages per request. Clear chat to start a fresh session.`
    );
  }

  return raw.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new ProxyError(400, 'VALIDATION_ERROR', `Message #${idx + 1} is invalid.`);
    }
    const rec = item as Record<string, unknown>;
    if (rec.role !== 'user' && rec.role !== 'assistant') {
      throw new ProxyError(400, 'VALIDATION_ERROR', `Message #${idx + 1} has an invalid role.`);
    }
    if (typeof rec.content !== 'string') {
      throw new ProxyError(400, 'VALIDATION_ERROR', `Message #${idx + 1} content must be text.`);
    }
    const trimmed = rec.content.trim();
    if (!trimmed) {
      throw new ProxyError(400, 'VALIDATION_ERROR', `Message #${idx + 1} cannot be empty.`);
    }
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      throw new ProxyError(
        400,
        'VALIDATION_ERROR',
        `Each message must be ${MAX_MESSAGE_CHARS} characters or fewer.`
      );
    }
    return { role: rec.role, content: trimmed };
  });
}

function mapError(err: unknown): ProxyError {
  if (err instanceof ProxyError) return err;
  const e = err as { status?: number; message?: string; name?: string };
  if (e?.name === 'AbortError') {
    return new ProxyError(504, 'TIMEOUT', 'Assistant request timed out after 30 seconds.');
  }
  const status = typeof e?.status === 'number' ? e.status : 0;
  const lower = String(e?.message ?? '').toLowerCase();

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return new ProxyError(
      429,
      'RATE_LIMITED',
      'Gemini quota or rate limit reached. Wait briefly or check your key in Settings > Secrets.'
    );
  }
  if (status === 401 || status === 403 || lower.includes('permission_denied')) {
    return new ProxyError(
      403,
      'PERMISSION_DENIED',
      'Gemini API access was denied. Check the API key in Settings > Secrets.'
    );
  }
  if (status === 400 && (lower.includes('api_key_invalid') || lower.includes('api key'))) {
    return new ProxyError(
      400,
      'API_KEY_INVALID',
      'Gemini API key was rejected. Check Settings > Secrets.'
    );
  }
  return new ProxyError(
    502,
    'UPSTREAM_ERROR',
    'Gemini assistant is temporarily unavailable. Please try again.'
  );
}

export async function runLabAssistantChat(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  const payload = body as Record<string, unknown>;
  const messages = validateMessages(payload.messages);
  const lastMsg = messages[messages.length - 1];
  if (lastMsg.role !== 'user') {
    throw new ProxyError(400, 'VALIDATION_ERROR', 'The final message must be from the user.');
  }

  const ai = getClient();

  // Format stateless conversation context cleanly using typed input steps
  const inputSteps = messages.map((m) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] }
  );

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ProxyError(504, 'TIMEOUT', 'Assistant request timed out after 30 seconds.'));
    }, REQUEST_TIMEOUT_MS);
  });

  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: LAB_ASSISTANT_SYSTEM_INSTRUCTION,
        input:
          messages.length === 1
            ? lastMsg.content
            : inputSteps,
        store: false,
      }),
      timeoutPromise,
    ]);

    const reply = interaction.output_text?.trim();
    if (!reply) {
      throw new ProxyError(502, 'BAD_MODEL_OUTPUT', 'Assistant returned an empty reply.');
    }

    return {
      model: GEMINI_MODEL,
      configured: isGeminiConfigured(),
      reply,
    };
  } catch (err) {
    throw mapError(err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
