import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ProxyError,
  generateClientQuote,
  generateDiagnosticsSummary,
  generatePageCopy,
  generateTaskTriage,
  isGeminiConfigured,
} from './server/rocksGemini.ts';
import { runLabAssistantChat } from './server/labAssistant.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Sliding-window rate limit per IP for AI proxy routes
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const requestBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const history = requestBuckets.get(ip) ?? [];
  const recent = history.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  requestBuckets.set(ip, recent);
  // Periodic pruning to keep memory bounded
  if (requestBuckets.size > 500) {
    for (const [key, timestamps] of requestBuckets.entries()) {
      const alive = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (alive.length === 0) requestBuckets.delete(key);
      else requestBuckets.set(key, alive);
    }
  }
  return false;
}

function sendProxyError(res: Response, err: unknown): void {
  if (err instanceof ProxyError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'Unexpected server error while handling request.',
  });
}

function handleRocksPost(
  handler: (body: unknown) => Promise<unknown>
): (req: Request, res: Response) => Promise<void> {
  return async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many requests in one minute. Wait briefly and try again.',
      });
      return;
    }

    try {
      const data = await handler(req.body);
      res.json(data);
    } catch (err) {
      sendProxyError(res, err);
    }
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  // Handle malformed JSON bodies cleanly
  app.use(
    (
      err: { status?: number; type?: string },
      _req: Request,
      res: Response,
      next: express.NextFunction
    ) => {
      if (err && err.type === 'entity.parse.failed') {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Request body must be valid JSON.',
        });
        return;
      }
      if (err && err.type === 'entity.too.large') {
        res.status(413).json({
          error: 'VALIDATION_ERROR',
          message: 'Request payload is too large (max 256 KB).',
        });
        return;
      }
      next(err);
    }
  );

  // Never serve raw uploaded files in public/assets/aistudio
  app.use((req, res, next) => {
    const raw = (req.url || '/').split('?')[0];
    let normalized = raw;
    try {
      normalized = decodeURIComponent(raw);
    } catch {
      res.status(400).end('Bad request');
      return;
    }
    const resolved = path.posix
      .normalize(normalized.replace(/\\/g, '/'))
      .toLowerCase();
    if (
      resolved === '/assets/aistudio' ||
      resolved.startsWith('/assets/aistudio/')
    ) {
      res.status(404).end('Not found');
      return;
    }
    next();
  });

  // Rocks Computers Gemini proxy routes
  app.get('/api/rocks/status', (_req, res) => {
    const configured = isGeminiConfigured();
    res.json({
      ok: true,
      configured,
      model: 'gemini-helium',
      message: configured
        ? 'Gemini proxy ready.'
        : 'Gemini API key not configured in Settings > Secrets.',
    });
  });

  app.post('/api/rocks/triage', handleRocksPost(generateTaskTriage));
  app.post('/api/rocks/diagnostics', handleRocksPost(generateDiagnosticsSummary));
  app.post('/api/rocks/quote', handleRocksPost(generateClientQuote));
  app.post('/api/rocks/page-copy', handleRocksPost(generatePageCopy));

  // DRACO10101 Cyber Lab defensive study assistant routes
  app.get('/api/lab/status', (_req, res) => {
    const configured = isGeminiConfigured();
    res.json({
      ok: true,
      configured,
      model: 'gemini-3.5-flash-lite',
      message: configured
        ? 'Assistant ready.'
        : 'Gemini API key not configured in Settings > Secrets.',
    });
  });
  app.post('/api/lab/assistant', handleRocksPost(runLabAssistantChat));

  // Ensure unknown /api/* requests return JSON 404 instead of SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: 'API endpoint not found.',
    });
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get(/.*/, (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DRACO10101 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
