import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { shop } from '../config';
import { getDb, schema } from '../lib/db';
import { emailQuerySchema } from '../lib/validation';
import { rateLimit } from '../middleware/rateLimit';

export const apiRoutes = new Hono<AppEnv>();

/**
 * GET /api/health — checks that the Worker, D1 and R2 are wired up correctly.
 * Handy right after connecting the project to Cloudflare.
 */
apiRoutes.get('/health', async (c) => {
  const checks: Record<string, string> = {
    worker: 'ok',
    d1: 'pending',
    r2: 'pending',
  };

  try {
    const row = await c.env.DB.prepare('SELECT 1 AS ok').first();
    checks.d1 = row ? 'ok' : 'error';
  } catch {
    checks.d1 =
      'error — run `wrangler d1 create mobile-shop-db`, paste the database_id into wrangler.jsonc, then `npm run db:migrate:remote`';
  }

  // Which D1 tables exist? (useful after running migrations/seed)
  const EXPECTED_TABLES = [
    'addresses', 'booking_status_history', 'bookings', 'cart_items', 'carts',
    'categories', 'coupons', 'order_items', 'orders', 'posts',
    'product_images', 'products', 'services', 'sessions', 'settings', 'users',
  ];
  let tables: { found: string[]; missing: string[] } = { found: [], missing: EXPECTED_TABLES };
  try {
    const res = await c.env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != 'd1_migrations' ORDER BY name"
    ).all();
    const found = (res.results ?? []).map((r) => String((r as { name: string }).name));
    tables = { found, missing: EXPECTED_TABLES.filter((t) => !found.includes(t)) };
  } catch {
    // d1 check above already reports the error
  }

  try {
    await c.env.BUCKET.head('health-check');
    checks.r2 = 'ok';
  } catch (err) {
    // R2.head() only fails for missing keys when the bucket itself is reachable.
    checks.r2 = String(err).includes('NoSuchBucket') ? 'error — bucket missing' : 'ok (empty bucket)';
  }

  return c.json({
    status: Object.values(checks).every((v) => v.startsWith('ok')) ? 'ok' : 'degraded',
    shop: shop.name,
    checks,
    tables,
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/check-email?email=… — used by the register form (HTMX).
 * Returns a small HTML fragment: available / taken / unknown.
 */
apiRoutes.get(
  '/check-email',
  rateLimit({ name: 'check-email', limit: 30, windowSeconds: 60 }),
  async (c) => {
    const parsed = emailQuerySchema.safeParse({ email: c.req.query('email') });
    if (!parsed.success) {
      return c.html(<span class="text-xs text-slate-400">Enter a valid email address</span>);
    }

    try {
      const db = getDb(c.env.DB);
      const rows = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.email, parsed.data.email))
        .limit(1);

      return rows.length > 0
        ? c.html(<span class="text-xs font-semibold text-red-400">✕ This email is already registered</span>)
        : c.html(<span class="text-xs font-semibold text-emerald-400">✓ Email is available</span>);
    } catch (err) {
      console.error('check-email failed:', err);
      return c.html(<span class="text-xs text-slate-400">Could not check availability right now</span>);
    }
  }
);

/** Placeholder for the versioned JSON API used by the storefront's HTMX layer. */
apiRoutes.get('/', (c) =>
  c.json({
    name: `${shop.name} API`,
    version: 'v0',
    endpoints: { health: '/api/health' },
  })
);
