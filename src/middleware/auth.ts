/**
 * Session & authorization middleware.
 */
import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { SESSION_COOKIE, getSessionUser } from '../lib/session';

/**
 * Loads the logged-in user (if any) into c.get('user').
 * Runs on every request; failures fall back to "anonymous" so the
 * storefront keeps working even before the DB is migrated.
 */
export const sessionMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  c.set('user', null);
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    try {
      c.set('user', await getSessionUser(c, token));
    } catch (err) {
      console.error('session lookup failed:', err);
    }
  }
  await next();
});

/** Requires a signed-in user; redirects guests to /account. */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get('user')) return c.redirect('/account');
  await next();
});

/** JSON 401 for API routes. */
export const requireAuthApi = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get('user')) return c.json({ error: 'Sign in required' }, 401);
  await next();
});

/**
 * Protects /admin — requires a logged-in user with role = admin.
 * Anonymous visitors are redirected to login; customers get 403.
 */
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get('user');
  if (!user) {
    return c.redirect(`/account?next=${encodeURIComponent(c.req.path)}`);
  }
  if (user.role !== 'admin') {
    return c.html(
      `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>Access denied</title>
       <link rel="stylesheet" href="/styles.css"/></head>
       <body class="flex min-h-screen items-center justify-center bg-slate-50">
       <div class="text-center">
       <p class="text-6xl font-extrabold text-red-500">403</p>
       <h1 class="mt-3 text-2xl font-extrabold">Access denied</h1>
       <p class="mt-2 text-slate-500">You need an admin account to view this page.</p>
       <a href="/" class="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-3 font-bold text-white">Go Home</a>
       </div></body></html>`,
      403
    );
  }
  await next();
});
