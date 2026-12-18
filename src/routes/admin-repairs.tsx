/**
 * Admin repair management (/admin/repairs/*):
 *   - Kanban board with SortableJS drag & drop (vendored)
 *   - List view with filters + pagination
 *   - Detail page: timeline, status form, final price, notes autosave
 *   - Print-optimized job card
 *   - Month calendar
 *   - Repair slot settings (/admin/settings/repair-slots)
 * Plus the JSON/HTML API under /api/admin/repairs/*.
 */
import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { Context } from 'hono';
import type { HtmlEscapedString } from 'hono/utils/html';
import type { JSX } from 'hono/jsx';
import { and, count, eq, like, ne, or, sql } from 'drizzle-orm';
import { shop, price } from '../config';
import { Layout, icons } from '../components/layout';
import { page } from '../lib/render';
import { getDb, schema } from '../lib/db';
import { requireAdmin } from '../middleware/auth';
import {
  canTransition,
  getSlotsConfig,
  saveSlotsConfig,
  shopToday,
  STATUS_LABELS,
  STATUS_TRANSITIONS,
  type BookingStatus,
} from '../lib/booking';
import { queueEmail, bookingStatusEmail } from '../lib/email';
import {
  adminNotesSchema,
  adminPriceSchema,
  adminStatusSchema,
  fieldErrors,
  repairSlotsFormSchema,
} from '../lib/validation';

/** JSX node: hono elements can be sync or async. */
type Node = HtmlEscapedString | Promise<HtmlEscapedString>;

/* ------------------------------------------------------------------ */
/* Shell + shared bits                                                 */
/* ------------------------------------------------------------------ */

export const adminRepairsRoutes = new Hono<AppEnv>();
export const adminRepairsApiRoutes = new Hono<AppEnv>();

adminRepairsRoutes.use('*', requireAdmin);

const requireAdminApi = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Sign in required' }, 401);
  if (user.role !== 'admin') return c.json({ error: 'Admin only' }, 403);
  await next();
});
adminRepairsApiRoutes.use('*', requireAdminApi);

const adminNav = [
  { label: 'Dashboard', href: '/admin' },
  { label: 'Kanban', href: '/admin/repairs' },
  { label: 'List', href: '/admin/repairs/list' },
  { label: 'Calendar', href: '/admin/repairs/calendar' },
  { label: 'Slot settings', href: '/admin/settings/repair-slots' },
];

function adminShell(c: Context<AppEnv>, title: string, active: string, content: Node): Response | Promise<Response> {
  return c.html(
    page(
      <Layout title={`${title} — Admin — ${shop.name}`} user={c.get('user')} noindex>
        <div class="min-h-screen bg-slate-100">
          <div class="border-b border-slate-200 bg-white">
            <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-4 py-3">
              <a href="/admin" class="mr-3 flex items-center gap-2 font-extrabold text-slate-900">
                <icons.wrench class="h-4 w-4 text-brand-600" />
                Repairs admin
              </a>
              {adminNav.map((l) => (
                <a
                  href={l.href}
                  class={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                    active === l.href ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {l.label}
                </a>
              ))}
            </div>
          </div>
          <div class="mx-auto max-w-7xl px-4 py-8">{content}</div>
        </div>
      </Layout>
    )
  );
}

const STATUS_COLORS: Record<BookingStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  received: 'bg-indigo-100 text-indigo-800',
  diagnosing: 'bg-violet-100 text-violet-800',
  repairing: 'bg-cyan-100 text-cyan-800',
  ready: 'bg-emerald-100 text-emerald-800',
  delivered: 'bg-slate-200 text-slate-700',
  cancelled: 'bg-red-100 text-red-700',
};

function statusBadge(status: BookingStatus): Node {
  return (
    <span class={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_COLORS[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

type BookingRow = {
  id: string;
  bookingNumber: string;
  guestName: string | null;
  guestPhone: string | null;
  guestEmail: string | null;
  deviceBrand: string;
  deviceModel: string;
  issueDescription: string;
  slotDate: string;
  slotTime: string;
  status: BookingStatus;
  estimatedPrice: number | null;
  finalPrice: number | null;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
};

function bookingCard(b: BookingRow, serviceName: string): Node {
  return (
    <div
      class="kanban-card cursor-grab rounded-xl border border-slate-200 bg-white p-3 shadow-sm hover:shadow-md"
      data-id={b.id}
    >
      <a href={`/admin/repairs/${b.id}`} class="block">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold text-brand-600">{b.bookingNumber}</span>
          <span class="text-[10px] text-slate-400">
            {b.slotDate.slice(5)} {b.slotTime}
          </span>
        </div>
        <p class="mt-1.5 truncate text-sm font-semibold text-slate-800">{b.guestName ?? '—'}</p>
        <p class="truncate text-xs text-slate-500">
          {b.deviceBrand} {b.deviceModel}
        </p>
        <p class="mt-1 truncate text-xs text-slate-400">{serviceName}</p>
      </a>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Kanban board                                                        */
/* ------------------------------------------------------------------ */

const KANBAN_ORDER: BookingStatus[] = [
  'pending',
  'confirmed',
  'received',
  'diagnosing',
  'repairing',
  'ready',
  'delivered',
  'cancelled',
];

const KANBAN_INIT = `
document.querySelectorAll('.kanban-cards').forEach((col) => {
  Sortable.create(col, {
    group: 'repairs',
    animation: 150,
    ghostClass: 'opacity-40',
    onAdd: async (evt) => {
      const card = evt.item;
      const id = card.dataset.id;
      const status = evt.to.dataset.status;
      const csrf = (document.cookie.match(/(?:^|; )csrf=([^;]+)/) || [])[1] || '';
      try {
        const res = await fetch('/api/admin/repairs/' + id + '/status', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-CSRF-Token': decodeURIComponent(csrf),
          },
          body: new URLSearchParams({ status: status, note: 'Moved on kanban' }),
        });
        if (!res.ok) throw new Error(await res.text());
        card.outerHTML = await res.text();
        showToast('Status updated');
      } catch (err) {
        evt.from.insertBefore(card, evt.from.children[evt.oldIndex] ?? null);
        showToast('Could not update status — card moved back', true);
      }
    },
  });
});
function showToast(msg, isError) {
  const el = document.createElement('div');
  el.className = 'fixed bottom-4 right-4 z-50 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg ' +
    (isError ? 'bg-red-600' : 'bg-emerald-600');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}
`;

adminRepairsRoutes.get('/repairs', async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db
    .select({
      b: schema.bookings,
      serviceName: schema.services.name,
    })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .orderBy(schema.bookings.slotDate, schema.bookings.slotTime);

  const byStatus = new Map<BookingStatus, Array<{ b: BookingRow; serviceName: string }>>();
  for (const s of KANBAN_ORDER) byStatus.set(s, []);
  for (const row of rows) {
    const list = byStatus.get(row.b.status) ?? [];
    list.push({ b: row.b as BookingRow, serviceName: row.serviceName ?? '—' });
    byStatus.set(row.b.status, list);
  }

  return adminShell(
    c,
    'Repair Kanban',
    '/admin/repairs',
    <div>
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Repair pipeline</h1>
          <p class="text-sm text-slate-500">Drag a card between columns to change its status.</p>
        </div>
        <a href="/admin/repairs/list" class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50">
          List view →
        </a>
      </div>

      <div class="overflow-x-auto pb-4">
        <div class="grid min-w-[1500px] grid-cols-8 gap-3">
          {KANBAN_ORDER.map((status) => {
            const cards = byStatus.get(status) ?? [];
            return (
              <div class="flex flex-col rounded-2xl bg-slate-200/60 p-2.5">
                <div class="mb-2.5 flex items-center justify-between px-1">
                  {statusBadge(status)}
                  <span class="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-500">{cards.length}</span>
                </div>
                <div class="kanban-cards flex min-h-[120px] flex-col gap-2.5" data-status={status}>
                  {cards.map(({ b, serviceName }) => bookingCard(b, serviceName))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <script src="/vendor/sortable.min.js" defer></script>
      <script dangerouslySetInnerHTML={{ __html: `window.addEventListener('DOMContentLoaded', () => { setTimeout(() => { ${KANBAN_INIT} }, 50); });` }}></script>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* List view                                                           */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 20;

adminRepairsRoutes.get('/repairs/list', async (c) => {
  const db = getDb(c.env.DB);
  const q = c.req.query('q') ?? '';
  const status = c.req.query('status') ?? '';
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  const pageNum = Math.max(1, Number(c.req.query('page') ?? '1') || 1);

  const conds = [];
  if (q) {
    const likeQ = `%${q}%`;
    conds.push(or(like(schema.bookings.bookingNumber, likeQ), like(schema.bookings.guestPhone, likeQ), like(schema.bookings.guestName, likeQ)));
  }
  if (status) conds.push(eq(schema.bookings.status, status as BookingStatus));
  if (from) conds.push(sql`${schema.bookings.slotDate} >= ${from}`);
  if (to) conds.push(sql`${schema.bookings.slotDate} <= ${to}`);
  const where = conds.length ? and(...conds) : undefined;

  const [totalRows] = await db.select({ n: count() }).from(schema.bookings).where(where);
  const total = totalRows?.n ?? 0;

  const rows = await db
    .select({ b: schema.bookings, serviceName: schema.services.name })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(where)
    .orderBy(schema.bookings.slotDate, schema.bookings.slotTime)
    .limit(PAGE_SIZE)
    .offset((pageNum - 1) * PAGE_SIZE);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return adminShell(
    c,
    'Repair list',
    '/admin/repairs/list',
    <div>
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">All bookings</h1>
      <p class="text-sm text-slate-500">{total} booking{total === 1 ? '' : 's'} found.</p>

      <form method="get" class="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-5">
        <input name="q" value={q} placeholder="Number, phone or name" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select name="status" class="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All statuses</option>
          {KANBAN_ORDER.map((s) => (
            <option value={s} selected={s === status}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <input type="date" name="from" value={from} class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="date" name="to" value={to} class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button class="rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700">Filter</button>
      </form>

      <div class="mt-5 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table class="w-full min-w-[800px] text-left text-sm">
          <thead class="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th class="px-4 py-3">Booking</th>
              <th class="px-4 py-3">Customer</th>
              <th class="px-4 py-3">Device</th>
              <th class="px-4 py-3">Service</th>
              <th class="px-4 py-3">Slot</th>
              <th class="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colspan={6} class="px-4 py-10 text-center text-slate-400">
                  No bookings yet — they'll show up here as customers book repairs.
                </td>
              </tr>
            ) : (
              rows.map(({ b, serviceName }) => (
                <tr class="border-b border-slate-50 hover:bg-slate-50">
                  <td class="px-4 py-3">
                    <a href={`/admin/repairs/${b.id}`} class="font-bold text-brand-600 hover:underline">
                      {b.bookingNumber}
                    </a>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold">{b.guestName ?? '—'}</div>
                    <div class="text-xs text-slate-400">{b.guestPhone ?? ''}</div>
                  </td>
                  <td class="px-4 py-3 text-slate-600">
                    {b.deviceBrand} {b.deviceModel}
                  </td>
                  <td class="px-4 py-3 text-slate-600">{serviceName ?? '—'}</td>
                  <td class="px-4 py-3 text-slate-600">
                    {b.slotDate} {b.slotTime}
                  </td>
                  <td class="px-4 py-3">{statusBadge(b.status)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <div class="mt-5 flex gap-2">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <a
              href={`/admin/repairs/list?q=${encodeURIComponent(q)}&status=${status}&from=${from}&to=${to}&page=${p}`}
              class={`rounded-lg px-3.5 py-2 text-sm font-bold ${
                p === pageNum ? 'bg-brand-600 text-white' : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              {p}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

adminRepairsRoutes.get('/repairs/calendar', async (c) => {
  const db = getDb(c.env.DB);
  const monthParam = c.req.query('month') ?? shopToday().slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : shopToday().slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const firstDay = new Date(Date.UTC(y as number, (m as number) - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y as number, m as number, 0)).getUTCDate();

  const counts = await db
    .select({ date: schema.bookings.slotDate, n: count() })
    .from(schema.bookings)
    .where(and(like(schema.bookings.slotDate, `${month}-%`), ne(schema.bookings.status, 'cancelled')))
    .groupBy(schema.bookings.slotDate);
  const countMap = new Map(counts.map((r) => [r.date, r.n]));

  const bookings = await db
    .select({ b: schema.bookings, serviceName: schema.services.name })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(like(schema.bookings.slotDate, `${month}-%`))
    .orderBy(schema.bookings.slotTime);
  const byDate = new Map<string, Array<{ b: BookingRow; serviceName: string | null }>>();
  for (const row of bookings) {
    const list = byDate.get(row.b.slotDate) ?? [];
    list.push({ b: row.b as BookingRow, serviceName: row.serviceName });
    byDate.set(row.b.slotDate, list);
  }

  const prevMonth = `${m === 1 ? (y as number) - 1 : y}-${String(m === 1 ? 12 : (m as number) - 1).padStart(2, '0')}`;
  const nextMonth = `${m === 12 ? (y as number) + 1 : y}-${String(m === 12 ? 1 : (m as number) + 1).padStart(2, '0')}`;

  return adminShell(
    c,
    'Repair calendar',
    '/admin/repairs/calendar',
    <div x-data="{ selected: null }">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Repair calendar</h1>
        <div class="flex items-center gap-2">
          <a href={`/admin/repairs/calendar?month=${prevMonth}`} class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-600">←</a>
          <span class="font-bold text-slate-700">{month}</span>
          <a href={`/admin/repairs/calendar?month=${nextMonth}`} class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-600">→</a>
        </div>
      </div>

      <div class="mt-6 grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-slate-400">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div class="py-2">{d}</div>
        ))}
      </div>
      <div class="grid grid-cols-7 gap-1.5">
        {Array.from({ length: firstDay }, (_, i) => (
          <div class="min-h-[64px] rounded-xl bg-slate-200/40"></div>
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, '0')}`;
          const n = countMap.get(day) ?? 0;
          const list = byDate.get(day) ?? [];
          return (
            <div
              class={`min-h-[64px] rounded-xl border p-2 text-left ${
                n > 0 ? 'cursor-pointer border-brand-200 bg-brand-50 hover:bg-brand-100' : 'border-slate-200 bg-white'
              }`}
              {...(n > 0 ? { 'x-on:click': `selected = selected === '${day}' ? null : '${day}'` } : {})}
            >
              <div class="flex items-start justify-between">
                <span class="text-sm font-bold text-slate-700">{i + 1}</span>
                {n > 0 ? <span class="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{n}</span> : null}
              </div>
            </div>
          );
        })}
      </div>

      <div class="mt-6 space-y-3">
        {Array.from(byDate.entries()).map(([day, list]) => (
          <div x-show={`selected === '${day}'`} x-cloak class="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 class="font-extrabold text-slate-900">{day} — {list.length} booking{list.length === 1 ? '' : 's'}</h2>
            <ul class="mt-3 space-y-2 text-sm">
              {list.map(({ b, serviceName }) => (
                <li class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2">
                  <a href={`/admin/repairs/${b.id}`} class="font-bold text-brand-600 hover:underline">
                    {b.bookingNumber}
                  </a>
                  <span class="text-slate-500">
                    {b.slotTime} · {b.guestName ?? '—'} · {b.deviceBrand} {b.deviceModel} · {serviceName ?? ''}
                  </span>
                  {statusBadge(b.status)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Detail page                                                         */
/* ------------------------------------------------------------------ */

adminRepairsRoutes.get('/repairs/:id', async (c) => {
  const db = getDb(c.env.DB);
  const id = c.req.param('id');
  const rows = await db
    .select({ b: schema.bookings, serviceName: schema.services.name, servicePrice: schema.services.basePrice })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(eq(schema.bookings.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return c.html(page(<Layout title="Not found" user={c.get('user')} noindex><p class="p-10">Booking not found.</p></Layout>), 404);
  const b = row.b as BookingRow;

  const history = await db
    .select()
    .from(schema.bookingStatusHistory)
    .where(eq(schema.bookingStatusHistory.bookingId, b.id))
    .orderBy(schema.bookingStatusHistory.createdAt);

  const updated = c.req.query('updated') === '1';
  const error = c.req.query('error');

  return adminShell(
    c,
    b.bookingNumber,
    '/admin/repairs',
    <div>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <a href="/admin/repairs" class="text-sm font-semibold text-slate-400 hover:text-slate-600">← Back to kanban</a>
          <h1 class="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            {b.bookingNumber} {statusBadge(b.status)}
          </h1>
        </div>
        <a
          href={`/admin/repairs/${b.id}/job-card`}
          class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
        >
          🖨 Print job card
        </a>
      </div>

      {updated ? (
        <div class="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Booking updated.
        </div>
      ) : null}
      {error ? (
        <div class="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        {/* left: info + timeline */}
        <div class="space-y-6 lg:col-span-2">
          <section class="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 class="font-extrabold text-slate-900">Booking details</h2>
            <dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Customer</dt><dd class="mt-0.5 font-semibold">{b.guestName ?? '—'}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Phone</dt><dd class="mt-0.5 font-semibold">{b.guestPhone ?? '—'}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Email</dt><dd class="mt-0.5 font-semibold">{b.guestEmail ?? '—'}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Service</dt><dd class="mt-0.5 font-semibold">{row.serviceName ?? '—'}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Device</dt><dd class="mt-0.5 font-semibold">{b.deviceBrand} {b.deviceModel}</dd></div>
              <div><dt class="text-xs font-semibold uppercase text-slate-400">Slot</dt><dd class="mt-0.5 font-semibold">{b.slotDate} at {b.slotTime}</dd></div>
              <div class="col-span-2">
                <dt class="text-xs font-semibold uppercase text-slate-400">Issue</dt>
                <dd class="mt-0.5 font-semibold">{b.issueDescription}</dd>
              </div>
            </dl>
          </section>

          <section class="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 class="font-extrabold text-slate-900">Status timeline</h2>
            <ol class="relative ml-3 mt-4 border-l-2 border-brand-100">
              {history.map((h) => (
                <li class="relative mb-5 ml-6">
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
        </div>

        {/* right: actions */}
        <div class="space-y-6">
          <section class="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 class="font-extrabold text-slate-900">Update status</h2>
            <form method="post" action={`/api/admin/repairs/${b.id}/status`} class="mt-4">
              <input type="hidden" name="_csrf" value={c.get('csrfToken')} />
              <input type="hidden" name="next" value={`/admin/repairs/${b.id}`} />
              <select name="status" class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">
                <option value="">Choose new status…</option>
                {STATUS_TRANSITIONS[b.status].map((s) => (
                  <option value={s}>{STATUS_LABELS[s]}</option>
                ))}
                {STATUS_TRANSITIONS[b.status].length === 0 ? (
                  <option value="" disabled>
                    {STATUS_LABELS[b.status]} is final
                  </option>
                ) : null}
              </select>
              <input name="note" placeholder="Note (optional)" class="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
              <button
                type="submit"
                disabled={STATUS_TRANSITIONS[b.status].length === 0}
                class="mt-3 w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Save status
              </button>
            </form>
          </section>

          <section class="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 class="font-extrabold text-slate-900">Final price</h2>
            <form method="post" action={`/api/admin/repairs/${b.id}/price`} class="mt-4">
              <input type="hidden" name="_csrf" value={c.get('csrfToken')} />
              <input type="hidden" name="next" value={`/admin/repairs/${b.id}`} />
              <label class="text-xs font-semibold uppercase text-slate-400">Final price (₹)</label>
              <input
                name="final_price"
                value={b.finalPrice != null ? (b.finalPrice / 100).toFixed(0) : ''}
                placeholder={row.servicePrice != null ? `Estimate: ₹${Math.round(row.servicePrice / 100)}` : '₹'}
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
              <button class="mt-3 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50">
                Save price
              </button>
            </form>
          </section>

          <section class="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 class="font-extrabold text-slate-900">Admin notes</h2>
            <form
              hx-post={`/api/admin/repairs/${b.id}/notes`}
              hx-trigger="keyup delay:1000"
              hx-target="#notes-status"
              hx-swap="innerHTML"
              class="mt-4"
            >
              <input type="hidden" name="_csrf" value={c.get('csrfToken')} />
              <textarea name="admin_notes" rows={5} class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Internal notes — autosaved…">
                {b.adminNotes ?? ''}
              </textarea>
              <p id="notes-status" class="mt-1.5 h-4 text-xs text-emerald-600"></p>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Job card (print)                                                    */
/* ------------------------------------------------------------------ */

adminRepairsRoutes.get('/repairs/:id/job-card', async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db
    .select({ b: schema.bookings, serviceName: schema.services.name })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(eq(schema.bookings.id, c.req.param('id')))
    .limit(1);
  const row = rows[0];
  if (!row) return c.notFound();
  const b = row.b as BookingRow;

  return c.html(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="robots" content="noindex, nofollow"/>
<title>Job card ${b.bookingNumber}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #f1f5f9; }
  .card { max-width: 760px; margin: 0 auto; background: #fff; border: 2px solid #0f172a; padding: 28px; }
  h1 { font-size: 20px; margin: 0; letter-spacing: 0.5px; }
  .row { display: flex; justify-content: space-between; gap: 16px; border-bottom: 1px solid #cbd5e1; padding: 8px 0; font-size: 14px; }
  .row .k { color: #475569; width: 160px; flex-shrink: 0; }
  .row .v { font-weight: bold; }
  .checklist { margin: 20px 0; padding: 0; list-style: none; font-size: 15px; }
  .checklist li { padding: 7px 0; border-bottom: 1px dashed #cbd5e1; }
  .sigs { display: flex; gap: 48px; margin-top: 56px; }
  .sig { flex: 1; text-align: center; font-size: 13px; color: #475569; }
  .sig .line { border-top: 1.5px solid #0f172a; margin-bottom: 6px; padding-top: 6px; }
  .noprint { max-width: 760px; margin: 0 auto 16px; }
  .noprint button { background: #0b1020; color: #fff; border: 0; border-radius: 10px; padding: 12px 22px; font-size: 15px; font-weight: bold; cursor: pointer; }
  @media print {
    body { background: #fff; padding: 0; }
    .noprint { display: none !important; }
    .card { border-width: 2px; max-width: 100%; }
  }
</style>
</head>
<body>
  <div class="noprint"><button onclick="window.print()">🖨 Print this job card</button></div>
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <h1>${shop.name} — Repair Job Card</h1>
        <p style="margin:6px 0 0;font-size:12px;color:#475569;">${shop.address} · ${shop.phone}</p>
      </div>
      <div style="text-align:right;">
        <p style="margin:0;font-size:12px;color:#475569;">Booking number</p>
        <p style="margin:2px 0 0;font-size:22px;font-weight:bold;">${b.bookingNumber}</p>
        <p style="margin:4px 0 0;font-size:12px;color:#475569;">Created: ${b.createdAt.slice(0, 16)}</p>
      </div>
    </div>

    <div style="margin-top:22px;">
      <div class="row"><span class="k">Customer</span><span class="v">${b.guestName ?? '—'}</span></div>
      <div class="row"><span class="k">Phone</span><span class="v">${b.guestPhone ?? '—'}</span></div>
      <div class="row"><span class="k">Device</span><span class="v">${b.deviceBrand} ${b.deviceModel}</span></div>
      <div class="row"><span class="k">Service</span><span class="v">${row.serviceName ?? '—'}</span></div>
      <div class="row"><span class="k">Issue</span><span class="v">${b.issueDescription}</span></div>
      <div class="row"><span class="k">Drop-off slot</span><span class="v">${b.slotDate} at ${b.slotTime}</span></div>
      <div class="row"><span class="k">Estimated price</span><span class="v">${b.estimatedPrice != null ? price(b.estimatedPrice) : '—'}</span></div>
      <div class="row"><span class="k">Final price</span><span class="v">${b.finalPrice != null ? price(b.finalPrice) : '__________'}</span></div>
    </div>

    <ul class="checklist">
      <li>Diagnosed &#9744;</li>
      <li>Parts ordered &#9744;</li>
      <li>Repaired &#9744;</li>
      <li>QC tested &#9744;</li>
    </ul>

    <div class="sigs">
      <div class="sig"><div class="line"></div>Technician signature</div>
      <div class="sig"><div class="line"></div>Customer signature</div>
    </div>
    <p style="margin-top:26px;font-size:11px;color:#64748b;">
      Warranty on replaced parts: 90 days unless stated otherwise. Water-damage and
      board-level repairs carry no warranty on unreplaced components. Devices not
      collected within 60 days may attract storage charges.
    </p>
  </div>
</body>
</html>`);
});

/* ------------------------------------------------------------------ */
/* Repair slot settings                                                */
/* ------------------------------------------------------------------ */

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

adminRepairsRoutes.get('/settings/repair-slots', async (c) => {
  const cfg = await getSlotsConfig(c);
  const saved = c.req.query('saved') === '1';
  const error = c.req.query('error');

  return adminShell(
    c,
    'Repair slot settings',
    '/admin/settings/repair-slots',
    <div class="max-w-2xl">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Repair slot settings</h1>
      <p class="text-sm text-slate-500">Controls the booking wizard's availability grid.</p>

      {saved ? (
        <div class="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Settings saved.</div>
      ) : null}
      {error ? (
        <div class="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <form method="post" action="/admin/settings/repair-slots" class="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <input type="hidden" name="_csrf" value={c.get('csrfToken')} />

        <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">Open days</p>
        <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DAY_NAMES.map((name, i) => (
            <label class="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <input
                type="checkbox"
                name="open_days"
                value={String(i)}
                checked={cfg.open_days.includes(i)}
                class="h-4 w-4 rounded border-slate-300"
              />
              {name}
            </label>
          ))}
        </div>

        <div class="mt-5 grid grid-cols-2 gap-4">
          <div>
            <label class="text-xs font-semibold uppercase text-slate-400">Start time</label>
            <input type="time" name="start" value={cfg.start} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          </div>
          <div>
            <label class="text-xs font-semibold uppercase text-slate-400">End time</label>
            <input type="time" name="end" value={cfg.end} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          </div>
          <div>
            <label class="text-xs font-semibold uppercase text-slate-400">Slot length (minutes)</label>
            <input type="number" name="slot_minutes" min="15" max="240" value={cfg.slot_minutes} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          </div>
          <div>
            <label class="text-xs font-semibold uppercase text-slate-400">Max bookings per slot</label>
            <input type="number" name="max_per_slot" min="1" max="20" value={cfg.max_per_slot} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          </div>
          <div>
            <label class="text-xs font-semibold uppercase text-slate-400">Bookable days ahead</label>
            <input type="number" name="advance_days" min="1" max="60" value={cfg.advance_days} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          </div>
        </div>

        <button class="mt-6 rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
          Save settings
        </button>
      </form>
    </div>
  );
});

adminRepairsRoutes.post('/settings/repair-slots', async (c) => {
  const body = await c.req.parseBody();
  const rawDays = body.open_days;
  const openDays = (Array.isArray(rawDays) ? rawDays : rawDays ? [rawDays] : []).map(Number);
  const parsed = repairSlotsFormSchema.safeParse({
    open_days: openDays,
    start: String(body.start ?? ''),
    end: String(body.end ?? ''),
    slot_minutes: body.slot_minutes,
    max_per_slot: body.max_per_slot,
    advance_days: body.advance_days,
  });
  if (!parsed.success) {
    const errs = Object.values(fieldErrors(parsed.error)).join(' ');
    return c.redirect(`/admin/settings/repair-slots?error=${encodeURIComponent(errs)}`);
  }
  const cfg = parsed.data;
  if (cfg.start >= cfg.end) {
    return c.redirect(`/admin/settings/repair-slots?error=${encodeURIComponent('End time must be after start time')}`);
  }
  await saveSlotsConfig(c, cfg);
  return c.redirect('/admin/settings/repair-slots?saved=1');
});

/* ------------------------------------------------------------------ */
/* API: status / notes / price                                         */
/* ------------------------------------------------------------------ */

function cardPartialHtml(b: BookingRow, serviceName: string): string {
  // Render the kanban card to a string so the fetch() in kanban JS can swap it in.
  // (JSX -> string via toString of HtmlEscapedString.)
  return String(bookingCard(b, serviceName));
}

async function loadBookingForUpdate(c: Context<AppEnv>, id: string) {
  const db = getDb(c.env.DB);
  const rows = await db
    .select({ b: schema.bookings, serviceName: schema.services.name })
    .from(schema.bookings)
    .leftJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(eq(schema.bookings.id, id))
    .limit(1);
  return rows[0] ?? null;
}

/** Shared status-change logic used by both the kanban fetch and the detail form. */
async function applyStatusChange(
  c: Context<AppEnv>,
  row: NonNullable<Awaited<ReturnType<typeof loadBookingForUpdate>>>,
  target: BookingStatus,
  note: string | undefined
): Promise<void> {
  const b = row.b as BookingRow;
  const db = getDb(c.env.DB);
  const now = new Date().toISOString();

  await db.batch([
    db
      .update(schema.bookings)
      .set({ status: target, updatedAt: now })
      .where(eq(schema.bookings.id, b.id)),
    db.insert(schema.bookingStatusHistory).values({
      id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`,
      bookingId: b.id,
      status: target,
      note: note ?? null,
      changedBy: 'admin',
      createdAt: now,
    }),
  ]);

  // customer status email on every change (fire-and-forget)
  const to = b.guestEmail;
  if (to) {
    queueEmail(c, {
      to,
      subject: `${shop.name}: ${b.bookingNumber} is now ${STATUS_LABELS[target]}`,
      html: bookingStatusEmail({
        bookingNumber: b.bookingNumber,
        service: row.serviceName ?? 'Repair service',
        device: `${b.deviceBrand} ${b.deviceModel}`,
        issue: b.issueDescription,
        slot: `${b.slotDate} at ${b.slotTime}`,
        estimated: b.estimatedPrice != null ? price(b.estimatedPrice) : '—',
        finalPrice: b.finalPrice != null ? price(b.finalPrice) : null,
        customerName: b.guestName ?? 'Customer',
        trackingUrl: `${new URL(c.req.url).origin}/repair/track`,
        statusLabel: STATUS_LABELS[target],
        note: note ?? null,
      }),
    });
  }
}

adminRepairsApiRoutes.post('/:id/status', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.parseBody();
  const next = typeof body.next === 'string' && body.next.startsWith('/admin/repairs/') ? body.next : null;

  const row = await loadBookingForUpdate(c, id);
  if (!row) {
    return next ? c.redirect(`${next}?error=${encodeURIComponent('Booking not found')}`) : c.json({ error: 'Booking not found' }, 404);
  }
  const b = row.b as BookingRow;

  const parsed = adminStatusSchema.safeParse({ status: body.status, note: body.note || undefined });
  if (!parsed.success) {
    const msg = Object.values(fieldErrors(parsed.error)).join(' ');
    return next ? c.redirect(`${next}?error=${encodeURIComponent(msg)}`) : c.json({ error: msg }, 400);
  }

  const target = parsed.data.status;
  if (!canTransition(b.status, target)) {
    const msg = `Invalid transition: ${STATUS_LABELS[b.status]} → ${STATUS_LABELS[target]}`;
    return next ? c.redirect(`${next}?error=${encodeURIComponent(msg)}`) : c.json({ error: msg }, 400);
  }

  await applyStatusChange(c, row, target, parsed.data.note);
  return next
    ? c.redirect(`${next}?updated=1`)
    : c.html(cardPartialHtml({ ...b, status: target }, row.serviceName ?? '—'), 200);
});

adminRepairsApiRoutes.post('/:id/notes', async (c) => {
  const row = await loadBookingForUpdate(c, c.req.param('id'));
  if (!row) return c.html('Not found', 404);
  const body = await c.req.parseBody();
  const parsed = adminNotesSchema.safeParse({ admin_notes: String(body.admin_notes ?? '') });
  if (!parsed.success) return c.html('Invalid note', 400);

  const db = getDb(c.env.DB);
  await db
    .update(schema.bookings)
    .set({ adminNotes: parsed.data.admin_notes, updatedAt: new Date().toISOString() })
    .where(eq(schema.bookings.id, row.b.id));
  return c.html('Saved ✓', 200);
});

adminRepairsApiRoutes.post('/:id/price', async (c) => {
  const row = await loadBookingForUpdate(c, c.req.param('id'));
  const body = await c.req.parseBody();
  const next = typeof body.next === 'string' && body.next.startsWith('/admin/repairs/') ? body.next : '/admin/repairs';
  if (!row) return c.redirect(`${next}?error=${encodeURIComponent('Booking not found')}`);

  const parsed = adminPriceSchema.safeParse({ final_price: String(body.final_price ?? '') });
  if (!parsed.success) {
    return c.redirect(`${next}?error=${encodeURIComponent('Enter a valid price')}`);
  }

  const db = getDb(c.env.DB);
  await db
    .update(schema.bookings)
    .set({ finalPrice: parsed.data.final_price, updatedAt: new Date().toISOString() })
    .where(eq(schema.bookings.id, row.b.id));
  return c.redirect(`${next}?updated=1`);
});
