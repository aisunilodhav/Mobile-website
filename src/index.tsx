/**
 * Mobile Shop — Cloudflare Worker entry point.
 *
 * One Worker serves everything:
 *   /            storefront (SSR, hono/jsx)
 *   /shop        e-commerce
 *   /repair      repair booking
 *   /blog        SEO blog
 *   /account     customer profile (auth)
 *   /admin       admin panel (role=admin required)
 *   /api/*       JSON API (health, HTMX endpoints)
 *   /media/*     R2 image/file serving
 */
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { logger } from 'hono/logger';
import { shop } from './config';
import { Layout } from './components/layout';
import { page } from './lib/render';
import { sessionMiddleware } from './middleware/auth';
import { csrfCookieMiddleware, csrfProtect } from './middleware/csrf';
import { homeRoutes } from './routes/home';
import { shopRoutes } from './routes/shop';
import { repairRoutes, repairApiRoutes } from './routes/repair';
import { blogRoutes } from './routes/blog';
import { accountRoutes } from './routes/account';
import { adminRoutes } from './routes/admin';
import { adminRepairsRoutes, adminRepairsApiRoutes } from './routes/admin-repairs';
import { apiRoutes } from './routes/api';
import { mediaRoutes } from './routes/media';

const app = new Hono<AppEnv>();

/* ---------------- middleware ---------------- */

app.use('*', logger());
app.use('*', secureHeaders());
app.use('*', sessionMiddleware);
app.use('*', csrfCookieMiddleware);
app.use('*', csrfProtect);

/* ---------------- routes ---------------- */

app.route('/', homeRoutes);
app.route('/shop', shopRoutes);
app.route('/repair', repairRoutes);
app.route('/blog', blogRoutes);
app.route('/account', accountRoutes);
app.route('/admin', adminRoutes);
app.route('/admin', adminRepairsRoutes);
app.route('/api', apiRoutes);
app.route('/api/repair', repairApiRoutes);
app.route('/api/admin/repairs', adminRepairsApiRoutes);
app.route('/media', mediaRoutes);

/* ---------------- 404 / 500 ---------------- */

app.notFound((c) =>
  c.html(
    page(
      <Layout title={`Page not found — ${shop.name}`} user={c.get('user')}>
        <section class="mx-auto max-w-3xl px-4 py-24 text-center">
          <p class="text-7xl font-extrabold text-brand-600">404</p>
          <h1 class="mt-4 text-3xl font-extrabold tracking-tight">Page not found</h1>
          <p class="mt-3 text-slate-500">
            The page you are looking for was moved, deleted, or never existed.
          </p>
          <div class="mt-8 flex justify-center gap-3">
            <a href="/" class="rounded-xl bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-700">
              Go Home
            </a>
            <a href="/repair" class="rounded-xl border border-slate-200 px-6 py-3 font-bold text-slate-700 hover:border-brand-300">
              Book a Repair
            </a>
          </div>
        </section>
      </Layout>
    ),
    404
  )
);

app.onError((err, c) => {
  console.error(err);
  return c.html(
    page(
      <Layout title={`Something went wrong — ${shop.name}`} user={c.get('user')}>
        <section class="mx-auto max-w-3xl px-4 py-24 text-center">
          <p class="text-7xl font-extrabold text-red-500">500</p>
          <h1 class="mt-4 text-3xl font-extrabold tracking-tight">Something went wrong</h1>
          <p class="mt-3 text-slate-500">
            Our team has been notified. Please try again in a moment.
          </p>
          <a href="/" class="mt-8 inline-block rounded-xl bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-700">
            Go Home
          </a>
        </section>
      </Layout>
    ),
    500
  )
});

export default app;
