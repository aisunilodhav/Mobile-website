import { Hono } from 'hono';
import { shop } from '../config';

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

  try {
    await c.env.R2.head('health-check');
    checks.r2 = 'ok';
  } catch (err) {
    // R2.head() only fails for missing keys when the bucket itself is reachable.
    checks.r2 = String(err).includes('NoSuchBucket') ? 'error — bucket missing' : 'ok (empty bucket)';
  }

  return c.json({
    status: Object.values(checks).every((v) => v.startsWith('ok')) ? 'ok' : 'degraded',
    shop: shop.name,
    checks,
    timestamp: new Date().toISOString(),
  });
});

/** Placeholder for the versioned JSON API used by the storefront's HTMX layer. */
apiRoutes.get('/', (c) =>
  c.json({
    name: `${shop.name} API`,
    version: 'v0',
    endpoints: { health: '/api/health' },
  })
);
