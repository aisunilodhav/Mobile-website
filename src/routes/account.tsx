/**
 * Account area — login, register, logout and the (Phase 1) profile dashboard.
 * All forms are SSR + CSRF-protected; validated with Zod; rate-limited via KV.
 */
import { Hono } from 'hono';
import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { eq } from 'drizzle-orm';
import { shop } from '../config';
import { Layout } from '../components/layout';
import { page } from '../lib/render';
import { getDb, schema } from '../lib/db';
import { hashPassword, verifyPassword } from '../lib/password';
import {
  SESSION_COOKIE,
  createSession,
  destroySession,
  safeNextPath,
} from '../lib/session';
import { registerSchema, loginSchema, fieldErrors } from '../lib/validation';
import { rateLimit } from '../middleware/rateLimit';

export const accountRoutes = new Hono<AppEnv>();

accountRoutes.use('/login', rateLimit({ name: 'login', limit: 10, windowSeconds: 600 }));
accountRoutes.use('/register', rateLimit({ name: 'register', limit: 5, windowSeconds: 600 }));

/* ------------------------------------------------------------------ */
/* Render helpers                                                      */
/* ------------------------------------------------------------------ */

type FormValues = Record<string, string>;
type FormErrors = Record<string, string>;
type AuthView = {
  loginErrors?: FormErrors;
  loginValues?: FormValues;
  registerErrors?: FormErrors;
  registerValues?: FormValues;
  notice?: string;
};

const inputCls =
  'mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
const inputErrCls =
  'mt-1.5 w-full rounded-xl border border-red-300 px-4 py-2.5 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100';

function FieldError({ message }: { message?: string }) {
  return message ? <p class="mt-1.5 text-xs font-semibold text-red-600">{message}</p> : null;
}

function renderAuth(c: Context<AppEnv>, view: AuthView = {}, status: 200 | 400 | 401 | 409 = 200) {
  const csrfToken = c.get('csrfToken');
  const nextPath = safeNextPath(c.req.query('next'));
  const loginAction = `/account/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`;
  const registerAction = `/account/register${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`;
  const lv = view.loginValues ?? {};
  const rv = view.registerValues ?? {};
  const le = view.loginErrors ?? {};
  const re = view.registerErrors ?? {};

  return c.html(
    page(
      <Layout title={`Sign in — ${shop.name}`} active="/account">
        <section class="mx-auto max-w-7xl px-4 py-14">
          {view.notice ? (
            <div class="mx-auto mb-8 max-w-2xl rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-semibold text-emerald-800">
              {view.notice}
            </div>
          ) : null}

          <div class="mx-auto grid max-w-4xl gap-10 lg:grid-cols-2">
            {/* ---------------- login ---------------- */}
            <div class="rounded-3xl border border-slate-200 p-8 sm:p-10">
              <h1 class="text-2xl font-extrabold tracking-tight">Sign in</h1>
              <p class="mt-2 text-sm text-slate-500">Welcome back — access your orders and bookings.</p>

              <form method="post" action={loginAction} class="mt-8 space-y-5">
                <input type="hidden" name="_csrf" value={csrfToken} />
                {le._ ? (
                  <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    {le._}
                  </div>
                ) : null}
                <label class="block">
                  <span class="text-sm font-bold text-slate-700">Email</span>
                  <input
                    type="email"
                    name="email"
                    required
                    autocomplete="email"
                    value={lv.email ?? ''}
                    class={le.email ? inputErrCls : inputCls}
                  />
                  <FieldError message={le.email} />
                </label>
                <label class="block" x-data="{ show: false }">
                  <span class="text-sm font-bold text-slate-700">Password</span>
                  <span class="relative mt-1.5 block">
                    <input
                      x-bind:type="show ? 'text' : 'password'"
                      type="password"
                      name="password"
                      required
                      autocomplete="current-password"
                      class={le.password ? `${inputErrCls} pr-16` : `${inputCls} pr-16`}
                    />
                    <button
                      type="button"
                      x-on:click="show = !show"
                      x-text="show ? 'Hide' : 'Show'"
                      class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-brand-600"
                    >
                      Show
                    </button>
                  </span>
                  <FieldError message={le.password} />
                </label>
                <button
                  type="submit"
                  class="w-full rounded-xl bg-brand-600 py-3 text-base font-bold text-white transition-colors hover:bg-brand-700"
                >
                  Sign In
                </button>
              </form>
            </div>

            {/* ---------------- register ---------------- */}
            <div class="rounded-3xl bg-ink-950 p-8 text-white sm:p-10">
              <h2 class="text-2xl font-extrabold tracking-tight">Create an account</h2>
              <p class="mt-2 text-sm text-slate-300">
                One account for everything — faster checkout, booking history and exclusive offers.
              </p>

              <form method="post" action={registerAction} class="mt-8 space-y-5">
                <input type="hidden" name="_csrf" value={csrfToken} />
                {re._ ? (
                  <div class="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300">
                    {re._}
                  </div>
                ) : null}
                <label class="block">
                  <span class="text-sm font-bold text-slate-200">Full name</span>
                  <input
                    type="text"
                    name="name"
                    required
                    autocomplete="name"
                    value={rv.name ?? ''}
                    placeholder="e.g. Rahul Patel"
                    class="mt-1.5 w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
                  />
                  <FieldError message={re.name} />
                </label>
                <label class="block">
                  <span class="text-sm font-bold text-slate-200">Email</span>
                  <input
                    type="email"
                    name="email"
                    required
                    autocomplete="email"
                    value={rv.email ?? ''}
                    placeholder="you@example.com"
                    hx-get="/api/check-email"
                    hx-trigger="keyup changed delay:500ms"
                    hx-target="#email-status"
                    hx-include="this"
                    class="mt-1.5 w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
                  />
                  <span id="email-status" class="mt-1.5 block text-xs font-semibold"></span>
                  <FieldError message={re.email} />
                </label>
                <label class="block">
                  <span class="text-sm font-bold text-slate-200">Phone</span>
                  <input
                    type="tel"
                    name="phone"
                    required
                    autocomplete="tel"
                    value={rv.phone ?? ''}
                    placeholder="+91 98765 43210"
                    class="mt-1.5 w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
                  />
                  <FieldError message={re.phone} />
                </label>
                <label class="block" x-data="{ show: false }">
                  <span class="text-sm font-bold text-slate-200">Password</span>
                  <span class="relative mt-1.5 block">
                    <input
                      x-bind:type="show ? 'text' : 'password'"
                      type="password"
                      name="password"
                      required
                      minlength={8}
                      autocomplete="new-password"
                      placeholder="At least 8 characters"
                      class="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 pr-16 text-sm text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      x-on:click="show = !show"
                      x-text="show ? 'Hide' : 'Show'"
                      class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-400"
                    >
                      Show
                    </button>
                  </span>
                  <FieldError message={re.password} />
                </label>
                <button
                  type="submit"
                  class="w-full rounded-xl bg-amber-400 py-3 text-base font-bold text-amber-950 transition-colors hover:bg-amber-300"
                >
                  Create Free Account
                </button>
                <p class="text-center text-xs text-slate-400">
                  By continuing you agree to our Terms of Service &amp; Privacy Policy.
                </p>
              </form>
            </div>
          </div>
        </section>
      </Layout>
    ),
    status
  );
}

function renderDashboard(c: Context<AppEnv>, user: SessionUser) {
  const csrfToken = c.get('csrfToken');
  return c.html(
    page(
      <Layout title={`My Account — ${shop.name}`} active="/account" user={user}>
        <section class="mx-auto max-w-7xl px-4 py-14">
          <div class="mx-auto max-w-2xl">
            <h1 class="text-3xl font-extrabold tracking-tight">My Account</h1>
            <p class="mt-2 text-slate-500">Manage your profile and security.</p>

            <div class="mt-8 rounded-3xl border border-slate-200 bg-white p-8">
              <div class="flex items-center gap-4">
                <span class="flex h-16 w-16 items-center justify-center rounded-full bg-brand-600 text-2xl font-extrabold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <div>
                  <p class="text-xl font-extrabold">{user.name}</p>
                  <p class="text-sm text-slate-500">{user.email}</p>
                </div>
                <span
                  class={`ml-auto rounded-full px-3 py-1 text-xs font-bold ${
                    user.role === 'admin' ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {user.role === 'admin' ? 'Admin' : 'Customer'}
                </span>
              </div>

              <dl class="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
                <div>
                  <dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Phone</dt>
                  <dd class="mt-1 font-semibold">{user.phone ?? '—'}</dd>
                </div>
                <div>
                  <dt class="text-xs font-semibold uppercase tracking-wider text-slate-400">Member since</dt>
                  <dd class="mt-1 font-semibold">{user.createdAt.slice(0, 10)}</dd>
                </div>
              </dl>

              {user.role === 'admin' ? (
                <a
                  href="/admin"
                  class="mt-8 inline-flex rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                >
                  Open Admin Panel →
                </a>
              ) : null}
            </div>

            <div class="mt-6 rounded-3xl border border-slate-200 bg-white p-8">
              <h2 class="text-lg font-extrabold">Security</h2>
              <p class="mt-1.5 text-sm text-slate-500">
                You are signed in on this device. Signing out removes this device's session.
              </p>
              <form method="post" action="/account/logout" class="mt-5">
                <input type="hidden" name="_csrf" value={csrfToken} />
                <button
                  type="submit"
                  class="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                >
                  Sign Out
                </button>
              </form>
            </div>
          </div>
        </section>
      </Layout>
    )
  );
}

/* ------------------------------------------------------------------ */
/* GET /account — dashboard or auth forms                              */
/* ------------------------------------------------------------------ */

accountRoutes.get('/', (c) => {
  const user = c.get('user');
  if (user) return renderDashboard(c, user);
  return renderAuth(c);
});

/* ------------------------------------------------------------------ */
/* POST /account/register                                              */
/* ------------------------------------------------------------------ */

accountRoutes.post('/register', async (c) => {
  const body = await c.req.parseBody();
  const values: FormValues = {
    name: typeof body['name'] === 'string' ? body['name'] : '',
    email: typeof body['email'] === 'string' ? body['email'] : '',
    phone: typeof body['phone'] === 'string' ? body['phone'] : '',
    password: '',
  };

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return renderAuth(c, { registerErrors: fieldErrors(parsed.error), registerValues: values }, 400);
  }

  const data = parsed.data;
  const db = getDb(c.env.DB);

  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, data.email))
    .limit(1);

  if (existing.length > 0) {
    return renderAuth(
      c,
      {
        registerErrors: { email: 'This email is already registered — try signing in instead.' },
        registerValues: { ...values, email: data.email },
      },
      409
    );
  }

  const passwordHash = await hashPassword(data.password);
  const inserted = await db
    .insert(schema.users)
    .values({
      name: data.name,
      email: data.email,
      phone: data.phone,
      passwordHash,
      role: 'customer',
    })
    .returning({ id: schema.users.id });

  const userId = inserted[0]?.id;
  if (userId === undefined) return c.html('Registration failed — please try again.', 500);

  await createSession(c, userId);
  return c.redirect(safeNextPath(c.req.query('next')) ?? '/account');
});

/* ------------------------------------------------------------------ */
/* POST /account/login                                                 */
/* ------------------------------------------------------------------ */

accountRoutes.post('/login', async (c) => {
  const body = await c.req.parseBody();
  const values: FormValues = {
    email: typeof body['email'] === 'string' ? body['email'] : '',
  };

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return renderAuth(c, { loginErrors: fieldErrors(parsed.error), loginValues: values }, 400);
  }

  const db = getDb(c.env.DB);
  const rows = await db
    .select({
      id: schema.users.id,
      passwordHash: schema.users.passwordHash,
    })
    .from(schema.users)
    .where(eq(schema.users.email, parsed.data.email))
    .limit(1);

  const user = rows[0];
  const valid = user ? await verifyPassword(parsed.data.password, user.passwordHash) : false;
  if (!user || !valid) {
    return renderAuth(
      c,
      {
        loginErrors: { _: 'Invalid email or password.' },
        loginValues: { email: parsed.data.email },
      },
      401
    );
  }

  await createSession(c, user.id);
  return c.redirect(safeNextPath(c.req.query('next')) ?? '/account');
});

/* ------------------------------------------------------------------ */
/* POST /account/logout                                                */
/* ------------------------------------------------------------------ */

accountRoutes.post('/logout', async (c) => {
  await destroySession(c);
  return c.redirect('/');
});
