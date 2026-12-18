import { Hono } from 'hono';
import { shop, price } from '../config';
import { icons } from '../components/layout';
import { page } from '../lib/render';
import { requireAdmin } from '../middleware/auth';

export const adminRoutes = new Hono<AppEnv>();

// Admin area requires a logged-in user with role = admin.
adminRoutes.use('*', requireAdmin);

const sidebar = [
  { label: 'Dashboard', href: '/admin', icon: icons.star },
  { label: 'Products', href: '/admin#products', icon: icons.cart },
  { label: 'Orders', href: '/admin#orders', icon: icons.truck },
  { label: 'Repair Bookings', href: '/admin#repairs', icon: icons.wrench },
  { label: 'Blog', href: '/admin#blog', icon: icons.phone },
  { label: 'Customers', href: '/admin#customers', icon: icons.shield },
  { label: 'Settings', href: '/admin#settings', icon: icons.shield },
];

adminRoutes.get('/', async (c) => {
  const user = c.get('user') as SessionUser;
  const csrfToken = c.get('csrfToken');

  // Real repair data (Phase 2)
  const { getDb, schema } = await import('../lib/db');
  const { count, eq, and, ne } = await import('drizzle-orm');
  const { shopToday } = await import('../lib/booking');
  const db = getDb(c.env.DB);
  const [pendingRow] = await db.select({ n: count() }).from(schema.bookings).where(eq(schema.bookings.status, 'pending'));
  const pendingCount = pendingRow?.n ?? 0;
  const today = shopToday();
  const todayBookings = await db
    .select({
      id: schema.bookings.id,
      bookingNumber: schema.bookings.bookingNumber,
      slotTime: schema.bookings.slotTime,
      guestName: schema.bookings.guestName,
      deviceBrand: schema.bookings.deviceBrand,
      deviceModel: schema.bookings.deviceModel,
      status: schema.bookings.status,
    })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.slotDate, today), ne(schema.bookings.status, 'cancelled')))
    .orderBy(schema.bookings.slotTime);

  return c.html(
    page(
      <div>
        {/* Admin uses its own chrome — no storefront header. */}
        <div class="flex min-h-screen bg-slate-100">
          {/* sidebar */}
          <aside class="hidden w-64 shrink-0 flex-col bg-ink-950 text-white lg:flex">
            <div class="flex items-center gap-2.5 border-b border-white/10 px-6 py-5">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600">
                <icons.phone class="h-5 w-5" />
              </span>
              <div>
                <p class="font-extrabold leading-tight">{shop.name}</p>
                <p class="text-[11px] uppercase tracking-widest text-slate-400">Admin Panel</p>
              </div>
            </div>
            <nav class="flex-1 space-y-1 px-3 py-4">
              {sidebar.map((item, i) => (
                <a
                  href={item.href}
                  class={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    i === 0 ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <item.icon class="h-4.5 w-4.5" />
                  {item.label}
                </a>
              ))}
            </nav>
            <div class="space-y-3 border-t border-white/10 px-6 py-4">
              <a href="/" class="block text-sm font-semibold text-slate-300 hover:text-white">← Back to store</a>
              <form method="post" action="/account/logout">
                <input type="hidden" name="_csrf" value={csrfToken} />
                <button type="submit" class="text-sm font-semibold text-slate-400 hover:text-white">
                  Sign out ({user.name.split(' ')[0]})
                </button>
              </form>
            </div>
          </aside>

          {/* main */}
          <div class="flex-1">
            <header class="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h1 class="text-xl font-extrabold tracking-tight">Dashboard</h1>
                <p class="text-sm text-slate-500">Welcome back, {user.name} 👋</p>
              </div>
              <div class="flex items-center gap-3">
                <span class="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  Preview — demo data
                </span>
                <span class="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              </div>
            </header>

            <main class="p-6">
              {/* stat cards */}
              <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['Revenue (30d)', price(48250000), '+12.4% vs last month'],
                  ['Orders', '86', '9 awaiting shipment'],
                  ['Pending Repairs', String(pendingCount), 'Bookings awaiting confirmation'],
                  ['New Customers', '120', '+18% this month'],
                ].map(([label, value, sub]) => (
                  <div class="rounded-2xl border border-slate-200 bg-white p-6">
                    <p class="text-sm font-semibold text-slate-500">{label}</p>
                    <p class="mt-2 text-3xl font-extrabold tracking-tight">{value}</p>
                    <p class="mt-1.5 text-xs font-semibold text-emerald-600">{sub}</p>
                  </div>
                ))}
              </div>

              <div class="mt-6 grid gap-6 lg:grid-cols-2">
                {/* real repair data (Phase 2) */}
                <section class="rounded-2xl border border-slate-200 bg-white p-6">
                  <div class="flex items-center justify-between">
                    <h2 class="font-extrabold">Today's bookings</h2>
                    <a href="/admin/repairs" class="text-sm font-bold text-brand-600 hover:underline">Open Kanban →</a>
                  </div>
                  <div class="mt-5 grid grid-cols-2 gap-3">
                    <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
                      <p class="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">Pending</p>
                      <p class="mt-3 text-2xl font-extrabold">{pendingCount}</p>
                      <p class="text-xs text-slate-500">repairs</p>
                    </div>
                    <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
                      <p class="inline-flex rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-800">Today</p>
                      <p class="mt-3 text-2xl font-extrabold">{todayBookings.length}</p>
                      <p class="text-xs text-slate-500">bookings</p>
                    </div>
                  </div>
                  <div class="mt-5 space-y-2.5">
                    {todayBookings.length === 0 ? (
                      <p class="rounded-xl border border-slate-100 px-4 py-6 text-center text-sm text-slate-400">
                        No bookings today yet.
                      </p>
                    ) : (
                      todayBookings.map((b) => (
                        <a href={`/admin/repairs/${b.id}`} class="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 hover:bg-slate-50">
                          <div>
                            <p class="text-sm font-bold">{b.bookingNumber}</p>
                            <p class="text-xs text-slate-500">{b.slotTime} · {b.deviceBrand} {b.deviceModel} · {b.guestName ?? '—'}</p>
                          </div>
                          <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{b.status}</span>
                        </a>
                      ))
                    )}
                  </div>
                </section>

                {/* recent orders */}
                <section class="rounded-2xl border border-slate-200 bg-white p-6">
                  <div class="flex items-center justify-between">
                    <h2 class="font-extrabold">Recent orders</h2>
                    <a href="/admin#orders" class="text-sm font-bold text-brand-600 hover:underline">View all →</a>
                  </div>
                  <table class="mt-5 w-full text-left text-sm">
                    <thead>
                      <tr class="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400">
                        <th class="pb-2.5 font-semibold">Order</th>
                        <th class="pb-2.5 font-semibold">Customer</th>
                        <th class="pb-2.5 font-semibold">Total</th>
                        <th class="pb-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-50">
                      {[
                        ['MS-2026-0198', 'Priya Shah', price(7199000), 'paid'],
                        ['MS-2026-0197', 'Amit Desai', price(129900), 'shipped'],
                        ['MS-2026-0196', 'Sneha Joshi', price(4299900), 'delivered'],
                        ['MS-2026-0195', 'Karan Mehta', price(1999900), 'pending'],
                      ].map(([id, name, total, status]) => (
                        <tr>
                          <td class="py-3 font-bold">{id}</td>
                          <td class="py-3 text-slate-600">{name}</td>
                          <td class="py-3 font-semibold">{total}</td>
                          <td class="py-3">
                            <span
                              class={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                status === 'delivered'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : status === 'pending'
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-blue-100 text-blue-700'
                              }`}
                            >
                              {status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>

              {/* phase note */}
              <div class="mt-6 rounded-2xl border border-brand-200 bg-brand-50 p-6">
                <p class="font-bold text-brand-900">🚀 Admin panel — next build phase</p>
                <p class="mt-1.5 max-w-3xl text-sm leading-relaxed text-brand-800">
                  This is a design preview. The full admin (product CRUD, order management,
                  repair Kanban with drag-and-drop, blog editor, coupons and settings) plugs
                  into the D1 schema that is already migrated. This area is locked to accounts
                  with <span class="font-mono font-bold">role = admin</span>.
                </p>
              </div>
            </main>
          </div>
        </div>
      </div>
    )
  );
});
