import { Hono } from 'hono';
import { shop, price } from '../config';
import { Layout, icons } from '../components/layout';
import { page } from '../lib/render';
import { demoProducts, demoPosts, demoServices } from '../lib/data';

export const homeRoutes = new Hono<AppEnv>();

const categories = [
  { name: 'Smartphones', desc: 'Latest 5G phones from top brands', href: '/shop', icon: icons.phone },
  { name: 'Accessories', desc: 'Cases, chargers, earbuds & more', href: '/shop', icon: icons.cart },
  { name: 'Repair Services', desc: 'Expert fixes, genuine parts', href: '/repair', icon: icons.wrench },
  { name: 'Deals', desc: 'Hand-picked offers this week', href: '/shop', icon: icons.star },
];

homeRoutes.get('/', (c) =>
  c.html(
    page(
      <Layout title={`${shop.name} — Smartphones, Accessories & Repairs in Patan`} active="/" user={c.get('user')}>
        {/* ============ HERO ============ */}
        <section class="relative overflow-hidden bg-ink-950 text-white">
          <img
            src="/images/hero.jpg"
            alt=""
            class="absolute inset-0 h-full w-full object-cover opacity-50"
            loading="eager"
          />
          <div class="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/80 to-transparent" />
          <div class="relative mx-auto max-w-7xl px-4 py-20 sm:py-28">
            <p class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-amber-300">
              <icons.wrench class="h-3.5 w-3.5" />
              Same-day repairs · Genuine parts
            </p>
            <h1 class="mt-6 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
              Everything for your phone,{' '}
              <span class="text-amber-400">under one roof.</span>
            </h1>
            <p class="mt-5 max-w-xl text-lg leading-relaxed text-slate-300">
              Buy the latest smartphones and accessories, or get expert repairs done the
              same day by certified technicians.
            </p>
            <div class="mt-8 flex flex-wrap gap-3">
              <a
                href="/repair"
                class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-brand-600/30 transition-colors hover:bg-brand-700"
              >
                <icons.wrench class="h-5 w-5" />
                Book a Repair
              </a>
              <a
                href="/shop"
                class="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-base font-bold text-white transition-colors hover:bg-white/20"
              >
                Shop Now
              </a>
            </div>

            <dl class="mt-12 grid max-w-2xl grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                ['2,400+', 'Repairs completed'],
                ['4.9★', 'Average rating'],
                ['90 days', 'Repair warranty'],
                ['30 min', 'Avg. turnaround'],
              ].map(([stat, label]) => (
                <div>
                  <dt class="text-2xl font-extrabold text-white">{stat}</dt>
                  <dd class="mt-1 text-sm text-slate-400">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ============ TRUST STRIP ============ */}
        <section class="border-b border-slate-100 bg-white">
          <div class="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [icons.shield, '90-Day Warranty', 'Every repair is covered — parts and labour.'],
              [icons.wrench, 'Certified Technicians', 'Trained experts for every brand and model.'],
              [icons.truck, 'Free Delivery', 'On all orders above ₹999 across Gujarat.'],
              [icons.star, 'Genuine Parts', 'Only original, quality-checked components.'],
            ].map(([Icon, title, desc]) => {
              const I = Icon as typeof icons.shield;
              return (
                <div class="flex items-start gap-3.5">
                  <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <I class="h-5 w-5" />
                  </span>
                  <div>
                    <h3 class="font-bold">{title as string}</h3>
                    <p class="mt-1 text-sm leading-relaxed text-slate-500">{desc as string}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ============ CATEGORIES ============ */}
        <section class="mx-auto max-w-7xl px-4 py-16">
          <div class="flex items-end justify-between">
            <div>
              <h2 class="text-3xl font-extrabold tracking-tight">Shop by category</h2>
              <p class="mt-2 text-slate-500">Find exactly what you need in seconds.</p>
            </div>
            <a href="/shop" class="hidden text-sm font-bold text-brand-600 hover:text-brand-700 sm:block">
              View all →
            </a>
          </div>

          <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <a
                href={cat.href}
                class="group rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-slate-200/60"
              >
                <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white">
                  <cat.icon class="h-6 w-6" />
                </span>
                <h3 class="mt-4 text-lg font-bold group-hover:text-brand-700">{cat.name}</h3>
                <p class="mt-1 text-sm text-slate-500">{cat.desc}</p>
              </a>
            ))}
          </div>
        </section>

        {/* ============ FEATURED PRODUCTS ============ */}
        <section class="bg-slate-50">
          <div class="mx-auto max-w-7xl px-4 py-16">
            <div class="flex items-end justify-between">
              <div>
                <h2 class="text-3xl font-extrabold tracking-tight">Featured phones</h2>
                <p class="mt-2 text-slate-500">Hand-picked bestsellers at the best prices.</p>
              </div>
              <a href="/shop" class="hidden text-sm font-bold text-brand-600 hover:text-brand-700 sm:block">
                View all →
              </a>
            </div>

            <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {demoProducts.map((p) => (
                <article class="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-xl hover:shadow-slate-200/60">
                  <div class="relative flex h-48 items-center justify-center bg-gradient-to-br from-slate-100 to-brand-50">
                    <span class="flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm">
                      <icons.phone class="h-10 w-10" />
                    </span>
                    {p.tag ? (
                      <span class="absolute left-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">
                        {p.tag}
                      </span>
                    ) : null}
                  </div>
                  <div class="p-5">
                    <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">{p.brand}</p>
                    <h3 class="mt-1 font-bold leading-snug">{p.name}</h3>
                    <div class="mt-3 flex items-baseline gap-2">
                      <span class="text-xl font-extrabold text-slate-900">{price(p.salePaise ?? p.pricePaise)}</span>
                      {p.salePaise ? (
                        <span class="text-sm text-slate-400 line-through">{price(p.pricePaise)}</span>
                      ) : null}
                    </div>
                    <a
                      href="/shop"
                      class="mt-4 block rounded-xl border border-slate-200 py-2.5 text-center text-sm font-bold text-slate-700 transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white"
                    >
                      View Details
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ============ REPAIR CTA ============ */}
        <section class="mx-auto max-w-7xl px-4 py-16">
          <div class="overflow-hidden rounded-3xl bg-ink-950 text-white">
            <div class="grid lg:grid-cols-2">
              <div class="p-10 sm:p-14">
                <p class="text-sm font-bold uppercase tracking-widest text-amber-400">Repair Services</p>
                <h2 class="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">
                  Broken screen? Weak battery? We fix it today.
                </h2>
                <p class="mt-4 max-w-md leading-relaxed text-slate-300">
                  Book a slot online, get an instant estimate, and track your repair status
                  live — from pickup to delivery.
                </p>
                <div class="mt-8 space-y-3">
                  {[
                    'Free diagnostics — pay only for the fix',
                    'Genuine parts with 90-day warranty',
                    'Live status tracking on every booking',
                  ].map((t) => (
                    <p class="flex items-center gap-2.5 text-slate-200">
                      <svg class="h-5 w-5 shrink-0 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                      {t}
                    </p>
                  ))}
                </div>
                <a
                  href="/repair"
                  class="mt-9 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-base font-bold text-amber-950 transition-colors hover:bg-amber-300"
                >
                  <icons.wrench class="h-5 w-5" />
                  Book Repair Now
                </a>
              </div>
              <div class="grid grid-cols-2 gap-px bg-white/10">
                {demoServices.slice(0, 4).map((s) => (
                  <div class="flex flex-col justify-between bg-ink-950/80 p-7">
                    <icons.wrench class="h-7 w-7 text-brand-400" />
                    <div class="mt-8">
                      <p class="font-bold">{s.name}</p>
                      <p class="mt-1 text-sm text-slate-400">
                        {s.fromPaise > 0 ? `From ${price(s.fromPaise)}` : 'Free estimate'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============ BLOG ============ */}
        <section class="mx-auto max-w-7xl px-4 pb-16">
          <div class="flex items-end justify-between">
            <div>
              <h2 class="text-3xl font-extrabold tracking-tight">From the blog</h2>
              <p class="mt-2 text-slate-500">Tips, guides and news from our experts.</p>
            </div>
            <a href="/blog" class="hidden text-sm font-bold text-brand-600 hover:text-brand-700 sm:block">
              All articles →
            </a>
          </div>

          <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {demoPosts.slice(0, 3).map((post) => (
              <a
                href={`/blog/${post.slug}`}
                class="group rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-slate-200/60"
              >
                <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {post.date} · {post.readMins} min read
                </p>
                <h3 class="mt-2 text-lg font-bold leading-snug group-hover:text-brand-700">{post.title}</h3>
                <p class="mt-2 text-sm leading-relaxed text-slate-500">{post.excerpt}</p>
                <p class="mt-4 text-sm font-bold text-brand-600">Read article →</p>
              </a>
            ))}
          </div>
        </section>
      </Layout>
    )
  )
);
