/**
 * CSRF protection — double-submit cookie pattern.
 *
 * A random token is stored in a (non-httpOnly) cookie and embedded in every
 * mutating form as a hidden `_csrf` field (or sent as the `X-CSRF-Token`
 * header by HTMX/Alpine requests). Cross-site requests cannot read the
 * cookie to forge the field, and cookies are SameSite=Lax on top of that.
 */
import { createMiddleware } from 'hono/factory';
import { getCookie, setCookie } from 'hono/cookie';
import { timingSafeEqualString } from '../lib/password';

export const CSRF_COOKIE = 'csrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_COOKIE_OPTIONS = {
  path: '/',
  httpOnly: false, // readable by HTMX/Alpine for AJAX headers
  secure: true,
  sameSite: 'Lax' as const,
  maxAge: 30 * 24 * 60 * 60,
};

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return hex;
}

/** Ensures every request carries a CSRF token in c.get('csrfToken'). */
export const csrfCookieMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  let token = getCookie(c, CSRF_COOKIE);
  if (!token || token.length !== 64) {
    token = randomToken();
    setCookie(c, CSRF_COOKIE, token, CSRF_COOKIE_OPTIONS);
  }
  c.set('csrfToken', token);
  await next();
});

/** Rejects mutating requests whose CSRF token is missing or wrong. */
export const csrfProtect = createMiddleware<AppEnv>(async (c, next) => {
  if (SAFE_METHODS.has(c.req.method)) return next();
  // Webhooks verify signatures instead (Razorpay HMAC etc).
  if (c.req.path.startsWith('/api/webhooks/')) return next();

  const cookie = getCookie(c, CSRF_COOKIE);
  const body = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
  const submitted =
    typeof body['_csrf'] === 'string'
      ? body['_csrf']
      : (c.req.header('X-CSRF-Token') ?? '');

  if (!cookie || !submitted || !timingSafeEqualString(cookie, submitted)) {
    return c.html(
      `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>Invalid request</title>
       <link rel="stylesheet" href="/styles.css"/></head>
       <body class="flex min-h-screen items-center justify-center bg-slate-50">
       <div class="text-center">
       <p class="text-6xl font-extrabold text-red-500">403</p>
       <h1 class="mt-3 text-2xl font-extrabold">Invalid or expired form token</h1>
       <p class="mt-2 text-slate-500">Please go back, refresh the page and try again.</p>
       <a href="javascript:history.back()" class="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-3 font-bold text-white">Go Back</a>
       </div></body></html>`,
      403
    );
  }
  return next();
});
