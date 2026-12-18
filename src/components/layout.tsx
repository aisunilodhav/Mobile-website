/**
 * Shared layout — full HTML document shell with header + footer.
 * Every page wraps its content in <Layout>.
 */
import type { FC } from 'hono/jsx';
import { shop } from '../config';

/* ---------------- icons (inline SVG) ---------------- */

type IconProps = { class?: string };

const PhoneIcon: FC<IconProps> = (p) => (
  <svg class={p.class ?? 'h-5 w-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="7" y="2" width="10" height="20" rx="2" />
    <line x1="11" y1="18" x2="13" y2="18" />
  </svg>
);

const WrenchIcon: FC<IconProps> = (p) => (
  <svg class={p.class ?? 'h-5 w-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4L15 12l-3-3 2.7-2.7z" />
  </svg>
);

const ShieldIcon: FC<IconProps> = (p) => (
  <svg class={p.class ?? 'h-5 w-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const TruckIcon: FC<IconProps> = (p) => (
  <svg class={p.class ?? 'h-5 w-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="1" y="6" width="13" height="10" rx="1" />
    <path d="M14 9h4l3 3v4h-7z" />
    <circle cx="5.5" cy="18" r="1.5" />
    <circle cx="17.5" cy="18" r="1.5" />
  </svg>
);

const StarIcon: FC<IconProps> = (p) => (
  <svg class={p.class ?? 'h-5 w-5'} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" />
  </svg>
);

const CartIcon: FC<IconProps> = (p) => (
  <svg class={p.class ?? 'h-5 w-5'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
  </svg>
);

export const icons = {
  phone: PhoneIcon,
  wrench: WrenchIcon,
  shield: ShieldIcon,
  truck: TruckIcon,
  star: StarIcon,
  cart: CartIcon,
};

/* ---------------- layout ---------------- */

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/repair', label: 'Repairs' },
  { href: '/blog', label: 'Blog' },
  { href: '/account', label: 'Account' },
];

export const Layout: FC<{
  title: string;
  description?: string;
  active?: string;
  user?: SessionUser | null;
  /** Adds <meta name="robots" content="noindex, nofollow"> (admin/track pages). */
  noindex?: boolean;
  children?: unknown;
}> = (props) => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      {props.noindex ? <meta name="robots" content="noindex, nofollow" /> : null}
      <title>{props.title}</title>
      <meta name="description" content={props.description ?? shop.description} />
      <meta property="og:title" content={props.title} />
      <meta property="og:description" content={props.description ?? shop.description} />
      <meta property="og:type" content="website" />
      <meta name="theme-color" content="#0b1020" />
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      <link rel="stylesheet" href="/styles.css" />
      <script src="/vendor/htmx.min.js" defer></script>
      <script src="/vendor/alpine.min.js" defer></script>
    </head>
    <body class="min-h-screen bg-white text-slate-900">
      {/* announcement bar */}
      <div class="bg-ink-950 text-white">
        <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 py-2 text-xs sm:text-sm">
          <span class="inline-flex items-center gap-1.5">
            <icons.shield class="h-3.5 w-3.5 text-amber-400" />
            90-day repair warranty
          </span>
          <span class="inline-flex items-center gap-1.5">
            <icons.truck class="h-3.5 w-3.5 text-amber-400" />
            Free delivery on orders above ₹999
          </span>
          <a href={`tel:${shop.phone.replace(/\s/g, '')}`} class="inline-flex items-center gap-1.5 underline-offset-2 hover:underline">
            <icons.phone class="h-3.5 w-3.5 text-amber-400" />
            {shop.phone}
          </a>
        </div>
      </div>

      {/* header */}
      <header class="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <a href="/" class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <icons.phone class="h-5 w-5" />
            </span>
            <span class="leading-tight">
              <span class="block text-lg font-extrabold tracking-tight">{shop.name}</span>
              <span class="block text-[11px] font-medium uppercase tracking-widest text-slate-500">{shop.tagline}</span>
            </span>
          </a>

          <nav class="hidden items-center gap-1 lg:flex" aria-label="Main">
            {navLinks.map((l) => (
              <a
                href={l.href}
                class={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  props.active === l.href
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div class="flex items-center gap-2">
            <a href="/shop" class="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-50 sm:inline-flex" aria-label="Cart">
              <icons.cart class="h-5 w-5" />
            </a>
            {props.user ? (
              <a
                href="/account"
                class="flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5 transition-colors hover:border-brand-300"
                aria-label="My account"
              >
                <span class="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                  {props.user.name.charAt(0).toUpperCase()}
                </span>
                <span class="hidden text-sm font-semibold text-slate-700 sm:block">
                  {props.user.name.split(' ')[0]}
                </span>
              </a>
            ) : (
              <a
                href="/account"
                class="rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Sign in
              </a>
            )}
            <a
              href="/repair"
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-700"
            >
              <icons.wrench class="h-4 w-4" />
              Book Repair
            </a>
          </div>
        </div>

        {/* mobile nav row */}
        <nav class="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-1.5 lg:hidden" aria-label="Mobile">
          {navLinks.map((l) => (
            <a
              href={l.href}
              class={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${
                props.active === l.href ? 'bg-brand-50 text-brand-700' : 'text-slate-600'
              }`}
            >
              {l.label}
            </a>
          ))}
        </nav>
      </header>

      <main>{props.children}</main>

      {/* footer */}
      <footer class="mt-20 bg-ink-950 text-slate-300">
        <div class="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div class="flex items-center gap-2.5">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                <icons.phone class="h-5 w-5 text-white" />
              </span>
              <span class="text-lg font-extrabold text-white">{shop.name}</span>
            </div>
            <p class="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
              Smartphones, accessories and expert repairs — everything for your phone under one roof.
            </p>
            <div class="mt-4 flex gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <icons.star class="h-4 w-4 text-amber-400" key={i} />
              ))}
              <span class="ml-1.5 text-sm text-slate-400">4.9 · 2,400+ repairs</span>
            </div>
          </div>

          <div>
            <h3 class="text-sm font-bold uppercase tracking-wider text-white">Shop</h3>
            <ul class="mt-4 space-y-2.5 text-sm">
              <li><a href="/shop" class="hover:text-white">Smartphones</a></li>
              <li><a href="/shop" class="hover:text-white">Accessories</a></li>
              <li><a href="/shop" class="hover:text-white">Best Deals</a></li>
              <li><a href="/shop" class="hover:text-white">New Arrivals</a></li>
            </ul>
          </div>

          <div>
            <h3 class="text-sm font-bold uppercase tracking-wider text-white">Support</h3>
            <ul class="mt-4 space-y-2.5 text-sm">
              <li><a href="/repair" class="hover:text-white">Book a Repair</a></li>
              <li><a href="/repair#track" class="hover:text-white">Track Booking</a></li>
              <li><a href="/blog" class="hover:text-white">Helpful Guides</a></li>
              <li><a href="/account" class="hover:text-white">My Account</a></li>
            </ul>
          </div>

          <div>
            <h3 class="text-sm font-bold uppercase tracking-wider text-white">Visit Us</h3>
            <ul class="mt-4 space-y-2.5 text-sm text-slate-400">
              <li>{shop.address}</li>
              <li>{shop.hours}</li>
              <li>
                <a href={`tel:${shop.phone.replace(/\s/g, '')}`} class="hover:text-white">{shop.phone}</a>
              </li>
              <li>
                <a href={`mailto:${shop.email}`} class="hover:text-white">{shop.email}</a>
              </li>
            </ul>
          </div>
        </div>

        <div class="border-t border-white/10">
          <div class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row">
            <p>© {new Date().getFullYear()} {shop.name}. All rights reserved.</p>
            <p class="flex gap-4">
              <a href="#" class="hover:text-slate-300">Privacy Policy</a>
              <a href="#" class="hover:text-slate-300">Terms of Service</a>
              <a href="#" class="hover:text-slate-300">Refund Policy</a>
            </p>
          </div>
        </div>
      </footer>
    </body>
  </html>
);
