import { Hono } from 'hono';
import { shop } from '../config';
import { Layout } from '../components/layout';
import { page } from '../lib/render';

export const accountRoutes = new Hono<AppEnv>();

accountRoutes.get('/', (c) =>
  c.html(
    page(
      <Layout title={`My Account — ${shop.name}`} description="Sign in to track your orders and repair bookings." active="/account">
        <section class="mx-auto max-w-7xl px-4 py-14">
          <div class="mx-auto grid max-w-4xl gap-10 lg:grid-cols-2">
            {/* login */}
            <div class="rounded-3xl border border-slate-200 p-8 sm:p-10">
              <h1 class="text-2xl font-extrabold tracking-tight">Sign in</h1>
              <p class="mt-2 text-sm text-slate-500">Welcome back — access your orders and bookings.</p>

              <form class="mt-8 space-y-5">
                <label class="block">
                  <span class="text-sm font-bold text-slate-700">Email or phone</span>
                  <input
                    type="text"
                    placeholder="you@example.com"
                    class="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </label>
                <label class="block">
                  <span class="text-sm font-bold text-slate-700">Password</span>
                  <input
                    type="password"
                    placeholder="••••••••"
                    class="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </label>
                <div class="flex items-center justify-between text-sm">
                  <label class="flex items-center gap-2 text-slate-600">
                    <input type="checkbox" class="rounded border-slate-300" />
                    Remember me
                  </label>
                  <a href="#" class="font-semibold text-brand-600 hover:underline">Forgot password?</a>
                </div>
                <button
                  type="button"
                  class="w-full rounded-xl bg-brand-600 py-3 text-base font-bold text-white transition-colors hover:bg-brand-700"
                >
                  Sign In
                </button>
              </form>
            </div>

            {/* register */}
            <div class="rounded-3xl bg-ink-950 p-8 text-white sm:p-10">
              <h2 class="text-2xl font-extrabold tracking-tight">Create an account</h2>
              <p class="mt-2 text-sm text-slate-300">
                One account for everything — faster checkout, booking history and
                exclusive member offers.
              </p>

              <ul class="mt-8 space-y-4">
                {[
                  'Track orders & repair bookings live',
                  'Save addresses for 1-click checkout',
                  'Early access to deals and new launches',
                  'Priority support from our team',
                ].map((t) => (
                  <li class="flex items-start gap-3">
                    <svg class="mt-0.5 h-5 w-5 shrink-0 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                    <span class="text-slate-200">{t}</span>
                  </li>
                ))}
              </ul>

              <a
                href="#"
                class="mt-9 block rounded-xl bg-amber-400 py-3 text-center text-base font-bold text-amber-950 transition-colors hover:bg-amber-300"
              >
                Create Free Account
              </a>
              <p class="mt-4 text-center text-xs text-slate-400">
                By continuing you agree to our Terms of Service & Privacy Policy.
              </p>
            </div>
          </div>
        </section>
      </Layout>
    )
  )
);
