import { Hono } from 'hono';
import { shop, price } from '../config';
import { Layout, icons } from '../components/layout';
import { page } from '../lib/render';
import { demoServices } from '../lib/data';

export const repairRoutes = new Hono<AppEnv>();

const brands = ['Samsung', 'Apple', 'Xiaomi / Redmi', 'OnePlus', 'realme', 'Vivo', 'Oppo', 'Motorola', 'Other'];

repairRoutes.get('/', (c) =>
  c.html(
    page(
      <Layout title={`Book a Repair — ${shop.name}`} description="Book mobile phone repairs online — screen, battery, charging port and more. Free diagnostics, genuine parts and same-day service." active="/repair" user={c.get('user')}>
        {/* head */}
        <section class="bg-ink-950 text-white">
          <div class="mx-auto max-w-7xl px-4 py-16">
            <p class="text-sm font-bold uppercase tracking-widest text-amber-400">Repair Services</p>
            <h1 class="mt-3 max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">
              Book a repair in under 60 seconds.
            </h1>
            <p class="mt-4 max-w-xl text-lg text-slate-300">
              Pick your service, choose a slot, and track everything live. Free diagnostics
              on every booking.
            </p>
          </div>
        </section>

        {/* how it works */}
        <section class="mx-auto max-w-7xl px-4 py-14">
          <h2 class="text-center text-3xl font-extrabold tracking-tight">How it works</h2>
          <div class="mt-10 grid gap-8 sm:grid-cols-3">
            {[
              ['1', 'Tell us the problem', 'Select your device, the issue, and pick a time slot that suits you.'],
              ['2', 'Free diagnostics', 'Our technician inspects the device and confirms the final price before any work.'],
              ['3', 'Repair & delivery', 'We fix it with genuine parts and deliver it back — often the same day.'],
            ].map(([step, title, desc]) => (
              <div class="text-center">
                <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
                  {step}
                </span>
                <h3 class="mt-4 text-lg font-bold">{title}</h3>
                <p class="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* services */}
        <section class="bg-slate-50">
          <div class="mx-auto max-w-7xl px-4 py-14">
            <h2 class="text-3xl font-extrabold tracking-tight">Services & starting prices</h2>
            <p class="mt-2 text-slate-500">Transparent pricing — no hidden charges, ever.</p>
            <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {demoServices.map((s) => (
                <div class="rounded-2xl border border-slate-200 bg-white p-6">
                  <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <icons.wrench class="h-5 w-5" />
                  </span>
                  <h3 class="mt-4 text-lg font-bold">{s.name}</h3>
                  <div class="mt-2 flex items-baseline justify-between">
                    <p class="text-sm text-slate-500">
                      {s.fromPaise > 0 ? (
                        <span>
                          From <span class="text-lg font-extrabold text-slate-900">{price(s.fromPaise)}</span>
                        </span>
                      ) : (
                        <span class="font-semibold text-emerald-600">Free estimate</span>
                      )}
                    </p>
                    <p class="text-xs font-semibold text-slate-400">~{s.minutes} min</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* booking form */}
        <section class="mx-auto max-w-7xl px-4 py-14">
          <div class="grid gap-10 lg:grid-cols-2">
            <div>
              <h2 class="text-3xl font-extrabold tracking-tight">Book your slot</h2>
              <p class="mt-3 leading-relaxed text-slate-500">
                Fill in the details and we will reserve a technician for your device.
                You will get a booking number and confirmation instantly.
              </p>

              <form class="mt-8 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div class="grid gap-5 sm:grid-cols-2">
                  <label class="block">
                    <span class="text-sm font-bold text-slate-700">Your name</span>
                    <input
                      type="text"
                      placeholder="e.g. Rahul Patel"
                      class="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                    />
                  </label>
                  <label class="block">
                    <span class="text-sm font-bold text-slate-700">Phone number</span>
                    <input
                      type="tel"
                      placeholder="+91 ..."
                      class="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                    />
                  </label>
                </div>

                <div class="grid gap-5 sm:grid-cols-2">
                  <label class="block">
                    <span class="text-sm font-bold text-slate-700">Service</span>
                    <select class="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500">
                      {demoServices.map((s) => (
                        <option>{s.name}</option>
                      ))}
                    </select>
                  </label>
                  <label class="block">
                    <span class="text-sm font-bold text-slate-700">Brand</span>
                    <select class="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500">
                      {brands.map((b) => (
                        <option>{b}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label class="block">
                  <span class="text-sm font-bold text-slate-700">Describe the issue</span>
                  <textarea
                    rows={3}
                    placeholder="e.g. Screen cracked after a fall, display flickering on the right side..."
                    class="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </label>

                <div>
                  <span class="text-sm font-bold text-slate-700">Preferred slot</span>
                  <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {['10:00 AM', '12:00 PM', '03:00 PM', '06:00 PM'].map((t, i) => (
                      <button
                        type="button"
                        class={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                          i === 0
                            ? 'border-brand-600 bg-brand-50 text-brand-700'
                            : 'border-slate-200 text-slate-600 hover:border-brand-300'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  class="w-full rounded-xl bg-brand-600 py-3.5 text-base font-bold text-white transition-colors hover:bg-brand-700"
                >
                  Confirm Booking
                </button>
                <p class="text-center text-xs text-slate-400">
                  Free diagnostics · No advance payment · Cancel anytime
                </p>
              </form>
            </div>

            {/* track + faq */}
            <div class="space-y-6">
              <div id="track" class="rounded-2xl bg-ink-950 p-8 text-white">
                <h3 class="text-2xl font-extrabold">Track your repair</h3>
                <p class="mt-2 text-slate-300">
                  Enter your booking number to see live status updates.
                </p>
                <div class="mt-6 flex gap-2">
                  <input
                    type="text"
                    placeholder="RB-2026-0001"
                    class="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    class="shrink-0 rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-300"
                  >
                    Track
                  </button>
                </div>
                <div class="mt-6 space-y-2 text-sm text-slate-400">
                  <p>💡 Tip: your booking number looks like <span class="font-mono text-amber-300">RB-2026-0042</span></p>
                </div>
              </div>

              <div class="rounded-2xl border border-slate-200 p-8">
                <h3 class="text-xl font-extrabold">Why customers trust us</h3>
                <ul class="mt-5 space-y-4">
                  {[
                    ['Free diagnostics', 'You only pay if you go ahead with the repair.'],
                    ['90-day warranty', 'On all parts and labour for every repair.'],
                    ['Genuine parts', 'Original components, quality-tested before fitting.'],
                    ['Price approval first', 'Nothing is fixed before you approve the quote.'],
                  ].map(([title, desc]) => (
                    <li class="flex gap-3">
                      <svg class="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                      <div>
                        <p class="font-bold">{title}</p>
                        <p class="text-sm text-slate-500">{desc}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </Layout>
    )
  )
);
