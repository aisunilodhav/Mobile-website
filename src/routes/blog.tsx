import { Hono } from 'hono';
import { shop } from '../config';
import { Layout, icons } from '../components/layout';
import { page } from '../lib/render';
import { demoPosts } from '../lib/data';

export const blogRoutes = new Hono<AppEnv>();

const featured = demoPosts[0]!;

blogRoutes.get('/', (c) =>
  c.html(
    page(
      <Layout title={`Blog — ${shop.name}`} description="Mobile phone tips, repair guides and buying advice from our expert technicians." active="/blog" user={c.get('user')}>
        {/* head */}
        <section class="border-b border-slate-200 bg-slate-50">
          <div class="mx-auto max-w-7xl px-4 py-12">
            <nav class="text-sm text-slate-500" aria-label="Breadcrumb">
              <a href="/" class="hover:text-brand-600">Home</a>
              <span class="mx-2">/</span>
              <span class="font-semibold text-slate-700">Blog</span>
            </nav>
            <h1 class="mt-3 text-4xl font-extrabold tracking-tight">Guides & Tips</h1>
            <p class="mt-2 max-w-2xl text-slate-500">
              Practical advice from the technicians who fix phones every day.
            </p>
          </div>
        </section>

        {/* featured post */}
        <section class="mx-auto max-w-7xl px-4 py-12">
          <a href={`/blog/${featured.slug}`} class="group grid overflow-hidden rounded-3xl border border-slate-200 lg:grid-cols-2">
            <div class="flex min-h-64 items-center justify-center bg-gradient-to-br from-brand-600 to-ink-950">
              <icons.wrench class="h-20 w-20 text-white/80" />
            </div>
            <div class="p-8 sm:p-12">
              <p class="text-xs font-bold uppercase tracking-widest text-brand-600">Featured · {featured.date}</p>
              <h2 class="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl group-hover:text-brand-700">
                {featured.title}
              </h2>
              <p class="mt-4 leading-relaxed text-slate-500">{featured.excerpt}</p>
              <p class="mt-6 inline-flex items-center gap-2 font-bold text-brand-600">
                Read article →
              </p>
            </div>
          </a>
        </section>

        {/* post grid */}
        <section class="mx-auto max-w-7xl px-4 pb-16">
          <h2 class="text-2xl font-extrabold tracking-tight">Latest articles</h2>
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {demoPosts.slice(1).map((post) => (
              <a
                href={`/blog/${post.slug}`}
                class="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-slate-200/60"
              >
                <div class="flex h-40 items-center justify-center bg-gradient-to-br from-slate-100 to-brand-50">
                  <icons.phone class="h-12 w-12 text-brand-300" />
                </div>
                <div class="p-6">
                  <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {post.date} · {post.readMins} min read
                  </p>
                  <h3 class="mt-2 text-lg font-bold leading-snug group-hover:text-brand-700">{post.title}</h3>
                  <p class="mt-2 text-sm leading-relaxed text-slate-500">{post.excerpt}</p>
                  <p class="mt-4 text-sm font-bold text-brand-600">Read article →</p>
                </div>
              </a>
            ))}
          </div>

          {/* newsletter */}
          <div class="mt-14 rounded-3xl bg-ink-950 p-8 text-center text-white sm:p-12">
            <icons.star class="mx-auto h-8 w-8 text-amber-400" />
            <h2 class="mt-4 text-2xl font-extrabold">Get tips & offers in your inbox</h2>
            <p class="mx-auto mt-2 max-w-md text-slate-300">
              One useful email a month — repair tips, new arrivals and exclusive deals.
            </p>
            <div class="mx-auto mt-6 flex max-w-md gap-2">
              <input
                type="email"
                placeholder="you@example.com"
                class="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
              />
              <button
                type="button"
                class="shrink-0 rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-300"
              >
                Subscribe
              </button>
            </div>
          </div>
        </section>
      </Layout>
    )
  )
);

/** Individual post pages — static demo content until the CMS lands. */
blogRoutes.get('/:slug', (c) => {
  const post = demoPosts.find((p) => p.slug === c.req.param('slug'));
  if (!post) return c.notFound();

  return c.html(
    page(
      <Layout title={`${post.title} — ${shop.name} Blog`} description={post.excerpt} active="/blog" user={c.get('user')}>
        <article class="mx-auto max-w-3xl px-4 py-14">
          <nav class="text-sm text-slate-500" aria-label="Breadcrumb">
            <a href="/" class="hover:text-brand-600">Home</a>
            <span class="mx-2">/</span>
            <a href="/blog" class="hover:text-brand-600">Blog</a>
            <span class="mx-2">/</span>
            <span class="font-semibold text-slate-700">{post.title}</span>
          </nav>

          <h1 class="mt-6 text-3xl font-extrabold leading-tight sm:text-4xl">{post.title}</h1>
          <p class="mt-4 text-sm text-slate-400">
            {post.date} · {post.readMins} min read · By the {shop.name} team
          </p>

          <div class="mt-8 space-y-5 text-lg leading-relaxed text-slate-700">
            <p>{post.excerpt}</p>
            <p>
              This article is a preview — the full post will be published from the admin
              blog editor once the CMS is connected to the D1 database. The schema for
              posts, categories, SEO meta and publishing workflow is already in place.
            </p>
            <p>
              Until then, explore our <a href="/repair" class="font-bold text-brand-600 hover:underline">repair services</a>{' '}
              or <a href="/shop" class="font-bold text-brand-600 hover:underline">shop the latest phones</a>.
            </p>
          </div>

          <div class="mt-10 rounded-2xl border border-brand-100 bg-brand-50 p-6">
            <p class="font-bold text-brand-900">Need help with your phone?</p>
            <p class="mt-1 text-sm text-brand-800">
              Our technicians are available {shop.hours}. Book a free diagnostic today.
            </p>
            <a
              href="/repair"
              class="mt-4 inline-flex rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
            >
              Book a Repair
            </a>
          </div>
        </article>
      </Layout>
    )
  );
});
