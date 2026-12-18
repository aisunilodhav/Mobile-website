/**
 * KV-based fixed-window rate limiting (with an in-memory fallback when the
 * KV namespace is not configured yet).
 */
import { createMiddleware } from 'hono/factory';

export type RateLimitOptions = {
  /** Bucket name, e.g. "login". */
  name: string;
  /** Max requests per window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
};

type MemoryEntry = { count: number; resetAt: number };
const memory = new Map<string, MemoryEntry>();

function memoryAllow(key: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

/** Fixed-window counter stored as "<count>|<windowEndMs>". */
function parseCounter(raw: string | null, windowSeconds: number): { count: number; end: number } {
  const now = Date.now();
  const [countStr, endStr] = (raw ?? '').split('|');
  const end = Number(endStr);
  if (!Number.isFinite(end) || end <= now) {
    return { count: 0, end: now + windowSeconds * 1000 };
  }
  return { count: Number(countStr) || 0, end };
}

/** Client IP — CF-Connecting-IP on Cloudflare, best-effort elsewhere. */
export function clientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  const cf = c.req.header('CF-Connecting-IP');
  if (cf) return cf;
  const forwarded = c.req.header('X-Forwarded-For');
  if (forwarded) return (forwarded.split(',')[0] ?? '').trim() || 'unknown';
  return 'local';
}

export function rateLimit(opts: RateLimitOptions) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const key = `rl:${opts.name}:${clientIp(c)}`;

    try {
      const kv = c.env.RATE_LIMIT;
      const counter = parseCounter(await kv.get(key), opts.windowSeconds);
      if (counter.count >= opts.limit) {
        return c.text('Too many requests — please try again later.', 429, {
          'Retry-After': String(Math.ceil((counter.end - Date.now()) / 1000)),
        });
      }
      await kv.put(key, `${counter.count + 1}|${counter.end}`, {
        expirationTtl: Math.max(60, Math.ceil((counter.end - Date.now()) / 1000)),
      });
    } catch {
      // KV unavailable (namespace not created yet) — best-effort fallback.
      if (!memoryAllow(key, opts.limit, opts.windowSeconds)) {
        return c.text('Too many requests — please try again later.', 429, {
          'Retry-After': String(opts.windowSeconds),
        });
      }
    }

    await next();
  });
}
