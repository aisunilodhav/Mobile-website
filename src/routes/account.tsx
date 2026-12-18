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
import { requireAuth } from '../middleware/auth';
import { STATUS_LABELS, type BookingStatus } from '../lib/booking';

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

// Friendly aliases (spec smoke-test routes).
accountRoutes.get('/login', (c) => c.redirect('/account'));
accountRoutes.get('/register', (c) => c.redirect('/account'));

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

/* ------------------------------------------------------------------ */
/* My Repairs — /account/bookings (Phase 2)                            */
/* ------------------------------------------------------------------ */

accountRoutes.use('/bookings', requireAuth);
accountRoutes.use('/bookings/*', requireAuth);

accountRoutes.get('/bookings', async (c) => {
  const user = c.get('user') as SessionUser;
  const db = getDb(c.env.DB);
  const rows = await db
    .select({ b: schema.bookings, serviceName: schema.services.name })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(eq(schema.bookings.userId, user.id))
    .orderBy(schema.bookings.slotDate, schema.bookings.slotTime);

  return c.html(
    page(
      <Layout title={`My Repairs — ${shop.name}`} active="/account" user={user}>
        <section class="mx-auto max-w-3xl px-4 py-12">
          <a href="/account" class="text-sm font-semibold text-slate-400 hover:text-slate-600">← My Account</a>
          <h1 class="mt-1 text-3xl font-extrabold tracking-tight">My Repairs</h1>
          <p class="mt-2 text-slate-500">Every repair you've booked with us.</p>

          {rows.length === 0 ? (
            <div class="mt-8 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
              <p class="text-4xl">🔧</p>
              <p class="mt-3 font-bold text-slate-700">No repairs booked yet</p>
              <p class="mt-1 text-sm text-slate-500">Booking a repair takes less than two minutes.</p>
              <a href="/repair" class="mt-5 inline-flex rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold text-white hover:bg-brand-700">
                Book a Repair
              </a>
            </div>
          ) : (
            <ul class="mt-8 space-y-3">
              {rows.map(({ b, serviceName }) => (
                <li>
                  <a
                    href={`/account/bookings/${b.id}`}
                    class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-sm"
                  >
                    <div>
                      <p class="text-sm font-extrabold text-brand-600">{b.bookingNumber}</p>
                      <p class="mt-0.5 font-semibold text-slate-800">
                        {b.deviceBrand} {b.deviceModel}
                      </p>
                      <p class="text-xs text-slate-500">
                        {serviceName ?? 'Repair service'} · {b.slotDate} at {b.slotTime}
                      </p>
                    </div>
                    <span
                      class={`rounded-full px-3 py-1 text-xs font-bold ${
                        b.status === 'cancelled'
                          ? 'bg-red-100 text-red-700'
                          : b.status === 'delivered'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-brand-50 text-brand-700'
                      }`}
                    >
                      {STATUS_LABELS[b.status as BookingStatus] ?? b.status}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Layout>
    )
  );
});

accountRoutes.get('/bookings/:id', async (c) => {
  const user = c.get('user') as SessionUser;
  const db = getDb(c.env.DB);
  const rows = await db
    .select({ b: schema.bookings, serviceName: schema.services.name })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(eq(schema.bookings.id, c.req.param('id')))
    .limit(1);
  const row = rows[0];
  // ownership check — someone else's booking is "not found"
  if (!row || row.b.userId !== user.id) {
    return c.html(
      page(
        <Layout title={`Not found — ${shop.name}`} user={user}>
          <p class="p-16 text-center text-slate-500">Booking not found.</p>
        </Layout>
      ),
      404
    );
  }
  const b = row.b;
  const history = await db
    .select()
    .from(schema.bookingStatusHistory)
    .where(eq(schema.bookingStatusHistory.bookingId, b.id))
    .orderBy(schema.bookingStatusHistory.createdAt);

  return c.html(
    page(
      <Layout title={`${b.bookingNumber} — My Repairs`} active="/account" user={user}>
        <section class="mx-auto max-w-3xl px-4 py-12">
          <a href="/account/bookings" class="text-sm font-semibold text-slate-400 hover:text-slate-600">← My Repairs</a>
          <div class="mt-1 flex flex-wrap items-center gap-3">
            <h1 class="text-3xl font-extrabold tracking-tight">{b.bookingNumber}</h1>
            <span
              class={`rounded-full px-3 py-1 text-xs font-bold ${
                b.status === 'cancelled'
                  ? 'bg-red-100 text-red-700'
                  : b.status === 'delivered'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-brand-50 text-brand-700'
              }`}
            >
              {STATUS_LABELS[b.status as BookingStatus] ?? b.status}
            </span>
          </div>

          <div class="mt-6 rounded-3xl border border-slate-200 bg-white p-6">
            <dl class="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Service</dt><dd class="mt-0.5 font-semibold">{row.serviceName ?? '—'}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Device</dt><dd class="mt-0.5 font-semibold">{b.deviceBrand} {b.deviceModel}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Drop-off slot</dt><dd class="mt-0.5 font-semibold">{b.slotDate} at {b.slotTime}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Estimated price</dt><dd class="mt-0.5 font-semibold">{b.estimatedPrice != null ? `₹${Math.round(b.estimatedPrice / 100)}` : '—'}</dd></div>
              {b.finalPrice != null ? (
                <div><dt class="text-xs font-semibold uppercase text-slate-400">Final price</dt><dd class="mt-0.5 font-semibold">₹{Math.round(b.finalPrice / 100)}</dd></div>
              ) : null}
              <div class="sm:col-span-2"><dt class="text-xs font-semibold uppercase text-slate-400">Issue</dt><dd class="mt-0.5 font-semibold">{b.issueDescription}</dd></div>
            </dl>
          </div>

          <h2 class="mb-3 mt-8 text-lg font-extrabold">Status timeline</h2>
          <ol class="relative ml-3 border-l-2 border-brand-100">
            {history.map((h) => (
              <li class="relative mb-6 ml-6">
                <span class="absolute -left-[31px] top-1 h-4 w-4 rounded-full border-2 border-white bg-brand-500"></span>
                <div class="text-sm font-bold text-slate-900">
                  {STATUS_LABELS[h.status as BookingStatus] ?? h.status}
                  <span class="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal text-slate-500">{h.changedBy}</span>
                </div>
                {h.note ? <p class="mt-0.5 text-xs text-slate-500">{h.note}</p> : null}
                <p class="mt-0.5 text-[11px] text-slate-400">{h.createdAt}</p>
              </li>
            ))}
          </ol>
        </section>
      </Layout>
    )
  );
});
