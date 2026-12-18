import { Hono } from 'hono';
import { shop, price } from '../config';
import { Layout, icons } from '../components/layout';
import { page } from '../lib/render';
import { demoProducts } from '../lib/data';

export const shopRoutes = new Hono<AppEnv>();

const filters = ['All', 'Smartphones', 'Feature Phones', 'Cases & Covers', 'Chargers', 'Earbuds', 'Power Banks'];

shopRoutes.get('/', (c) =>
  c.html(
    page(
      <Layout title={`Shop — ${shop.name}`} description="Buy smartphones and mobile accessories at the best prices. Genuine products, free delivery and easy returns." active="/shop" user={c.get('user')}>
        {/* page head */}
        <section class="border-b border-slate-200 bg-slate-50">
          <div class="mx-auto max-w-7xl px-4 py-12">
            <nav class="text-sm text-slate-500" aria-label="Breadcrumb">
              <a href="/" class="hover:text-brand-600">Home</a>
              <span class="mx-2">/</span>
              <span class="font-semibold text-slate-700">Shop</span>
            </nav>
            <h1 class="mt-3 text-4xl font-extrabold tracking-tight">Shop</h1>
            <p class="mt-2 max-w-2xl text-slate-500">
              Genuine smartphones and accessories from the brands you trust — with free
              delivery on orders above ₹999.
            </p>
          </div>
        </section>

        {/* filters */}
        <section class="sticky top-[calc(var(--spacing)*0)] z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div class="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-3.5">
            {filters.map((f, i) => (
              <button
                type="button"
                class={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  i === 0
                    ? 'bg-brand-600 text-white'
                    : 'border border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </section>

        {/* product grid */}
        <section class="mx-auto max-w-7xl px-4 py-12">
          <div class="flex items-center justify-between">
            <p class="text-sm text-slate-500">
              Showing <span class="font-bold text-slate-900">{demoProducts.length}</span> products
            </p>
            <label class="flex items-center gap-2 text-sm text-slate-500">
              Sort by:
              <select class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">
                <option>Popularity</option>
                <option>Price: Low to High</option>
                <option>Price: High to Low</option>
                <option>Newest First</option>
              </select>
            </label>
          </div>

          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {demoProducts.map((p) => (
              <article class="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-xl hover:shadow-slate-200/60">
                <div class="relative flex h-52 items-center justify-center bg-gradient-to-br from-slate-100 to-brand-50">
                  <span class="flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm">
                    <icons.phone class="h-10 w-10" />
                  </span>
                  {p.tag ? (
                    <span class="absolute left-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">
                      {p.tag}
                    </span>
                  ) : null}
                  <span class="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    In Stock
                  </span>
                </div>
                <div class="p-5">
                  <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">{p.brand}</p>
                  <h2 class="mt-1 font-bold leading-snug">{p.name}</h2>
                  <div class="mt-3 flex items-baseline gap-2">
                    <span class="text-xl font-extrabold">{price(p.salePaise ?? p.pricePaise)}</span>
                    {p.salePaise ? (
                      <span class="text-sm text-slate-400 line-through">{price(p.pricePaise)}</span>
                    ) : null}
                    {p.salePaise ? (
                      <span class="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        {Math.round((1 - p.salePaise / p.pricePaise) * 100)}% OFF
                      </span>
                    ) : null}
                  </div>
                  <div class="mt-4 flex gap-2">
                    <button
                      type="button"
                      class="flex-1 rounded-xl bg-brand-600 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-700"
                    >
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      class="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:border-brand-600 hover:text-brand-700"
                    >
                      ♡
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* pagination */}
          <nav class="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
            <button type="button" class="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-400">
              ← Prev
            </button>
            {[1, 2, 3].map((n) => (
              <button
                type="button"
                class={`h-10 w-10 rounded-lg text-sm font-bold ${
                  n === 1 ? 'bg-brand-600 text-white' : 'border border-slate-200 text-slate-600 hover:border-brand-300'
                }`}
              >
                {n}
              </button>
            ))}
            <button type="button" class="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">
              Next →
            </button>
          </nav>
        </section>
      </Layout>
    )
  )
);
