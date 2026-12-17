// draco-guard.js — Lightweight, memory-bounded edge & API defence middleware
// Compatible with Node.js HTTP servers and Express (Termux / Linux / Windows).

const DEFAULT_OPTIONS = {
  windowMs: 60_000,
  maxReqPerWindow: 45,
  maxUniquePaths: 15,
  maxTrackedClients: 2048,
  trustProxy: false,
  trustedProxyHeader: 'cf-connecting-ip',
  onEvent: defaultLogEvent,
};

const SUSPICIOUS_UA = /(artex-enrich|norma\/|sqlmap|nuclei|ffuf)/i;
const TRAP_PATHS = /^\/(\.env|\.git|wp-login\.php|wp-admin|actuator|api\/debug)(\/|$)/i;

function sanitizeField(value, maxLen = 240) {
  return String(value || '')
    .replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ')
    .slice(0, maxLen);
}

function normalizePath(rawUrl) {
  const pathOnly = String(rawUrl || '/').split('?')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(pathOnly);
  } catch {
    return null;
  }
  const parts = decoded.replace(/\\/g, '/').split('/');
  const resolved = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return '/' + resolved.join('/');
}

function defaultLogEvent(severity, rule, details) {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      brand: 'DRACO10101',
      lab: 'Draco Cyber Lab',
      severity,
      rule,
      ...details,
    })
  );
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(payload);
}

export function createDracoGuard(userOptions = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...userOptions };
  const clients = new Map();

  function pruneExpired(now) {
    for (const [key, entry] of clients.entries()) {
      if (now - entry.windowStart > opts.windowMs) {
        clients.delete(key);
      }
    }
    while (clients.size >= opts.maxTrackedClients) {
      const oldestKey = clients.keys().next().value;
      if (oldestKey === undefined) break;
      clients.delete(oldestKey);
    }
  }

  return function dracoGuard(req, res, next) {
    const now = Date.now();
    const remote = req.socket?.remoteAddress || 'unknown';
    const forwardedRaw = opts.trustProxy ? req.headers?.[opts.trustedProxyHeader] : undefined;
    const forwardedFirst = String(Array.isArray(forwardedRaw) ? forwardedRaw[0] : forwardedRaw || '')
      .split(',')[0]
      .trim();
    const ip = sanitizeField(forwardedFirst || remote, 64);
    const ua = sanitizeField(req.headers?.['user-agent'] || '', 240);
    const normalizedPath = normalizePath(req.url);

    if (normalizedPath === null) {
      opts.onEvent('MEDIUM', 'malformed_path', { ip, ua });
      return sendJson(res, 400, { error: 'Bad request' });
    }

    const safePath = sanitizeField(normalizedPath, 240);

    if (TRAP_PATHS.test(normalizedPath) || SUSPICIOUS_UA.test(ua)) {
      opts.onEvent('HIGH', 'indicator_hit', { ip, path: safePath, ua });
      return sendJson(res, 403, { error: 'Forbidden' });
    }

    let entry = clients.get(ip);
    if (!entry || now - entry.windowStart > opts.windowMs) {
      if (!entry && clients.size >= opts.maxTrackedClients) {
        pruneExpired(now);
      }
      entry = { windowStart: now, count: 0, paths: new Set(), burstLogged: false };
      clients.set(ip, entry);
    }

    entry.count += 1;
    if (entry.paths.size <= opts.maxUniquePaths) {
      entry.paths.add(safePath);
    }

    if (entry.count > opts.maxReqPerWindow || entry.paths.size > opts.maxUniquePaths) {
      const retryAfter = Math.max(1, Math.ceil((opts.windowMs - (now - entry.windowStart)) / 1000));
      if (!entry.burstLogged) {
        entry.burstLogged = true;
        opts.onEvent('HIGH', 'agentic_burst', {
          ip,
          count: entry.count,
          uniquePaths: entry.paths.size,
          ua,
        });
      }
      return sendJson(
        res,
        429,
        { error: 'Rate limit exceeded' },
        { 'Retry-After': String(retryAfter) }
      );
    }

    return next();
  };
}

export const dracoGuard = createDracoGuard();
