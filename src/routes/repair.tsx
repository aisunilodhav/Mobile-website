/**
 * Repair booking: 6-step SSR+HTMX wizard (/repair), guest tracking
 * (/repair/track) and the /api/repair/* partial endpoints.
 *
 * Wizard state is carried in hidden inputs at every step and fully
 * re-validated with Zod on the server at each POST and again on confirm.
 */
import { Hono } from 'hono';
import { and, eq, ne } from 'drizzle-orm';
import type { Context } from 'hono';
import { html } from 'hono/html';
import type { HtmlEscapedString } from 'hono/utils/html';
import type { JSX } from 'hono/jsx';
import { shop } from '../config';
import { getDb, schema } from '../lib/db';
import { deviceBrands, deviceModels, isDeviceBrand } from '../lib/device-data';
import {
  createBooking,
  getSlotAvailability,
  getSlotsConfig,
  isSlotFree,
  shopToday,
  STATUS_LABELS,
  validDates,
  type RepairSlotsConfig,
  type SlotInfo,
} from '../lib/booking';
import { queueEmail, bookingConfirmationEmail, adminBookingAlertEmail, bookingStatusEmail } from '../lib/email';
import { rateLimit } from '../middleware/rateLimit';
import { fieldErrors, normalizePhone } from '../lib/validation';
import {
  confirmSchema,
  step1Schema,
  step2Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  trackSchema,
} from '../lib/validation';
import { page } from '../lib/render';
import { Layout } from '../components/layout';

/** JSX node: hono elements can be sync or async. */
type Node = HtmlEscapedString | Promise<HtmlEscapedString>;

/* ------------------------------------------------------------------ */
/* Wizard state                                                        */
/* ------------------------------------------------------------------ */

type WizardState = {
  service_id: string;
  brand: string;
  model: string;
  issue: string;
  slot_date: string;
  slot_time: string;
  name: string;
  phone: string;
  email: string;
};

const EMPTY_STATE: WizardState = {
  service_id: '',
  brand: '',
  model: '',
  issue: '',
  slot_date: '',
  slot_time: '',
  name: '',
  phone: '',
  email: '',
};

function fullPage(
  c: Context<AppEnv>,
  title: string,
  content: Node,
  opts?: { noindex?: boolean }
): Response | Promise<Response> {
  return c.html(
    page(
      <Layout title={title} active="/repair" user={c.get('user')} noindex={opts?.noindex}>
        {content}
      </Layout>
    )
  );
}

function pickState(body: Record<string, unknown>): Partial<WizardState> {
  const out: Partial<WizardState> = {};
  for (const k of Object.keys(EMPTY_STATE) as (keyof WizardState)[]) {
    const v = body[k];
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

function hiddenFields(state: Partial<WizardState>, keys: (keyof WizardState)[]): Node {
  return (
    <>
      {keys.map((k) => (
        <input type="hidden" name={k} value={state[k] ?? ''} />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Shared partial chrome                                               */
/* ------------------------------------------------------------------ */

const STEP_LABELS = ['Service', 'Device', 'Issue', 'Slot', 'Your details', 'Confirm'] as const;

function progress(current: number): Node {
  return (
    <ol class="flex flex-wrap items-center gap-2 mb-6 text-xs">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li class={`flex items-center gap-1.5 ${active ? 'text-indigo-600 font-bold' : done ? 'text-indigo-500' : 'text-slate-400'}`}>
            <span
              class={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                active
                  ? 'bg-indigo-600 text-white'
                  : done
                    ? 'bg-indigo-100 text-indigo-600'
                    : 'bg-slate-100 text-slate-500'
              }`}
            >
              {done ? '✓' : n}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

function errorBox(message: string | undefined): Node | '' {
  if (!message) return '';
  return (
    <div class="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
      {message}
    </div>
  );
}

function fieldError(errors: Record<string, string>, key: string): Node | '' {
  const msg = errors[key];
  if (!msg) return '';
  return <p class="mt-1 text-xs text-red-600">{msg}</p>;
}

/* ------------------------------------------------------------------ */
/* Step partials                                                       */
/* ------------------------------------------------------------------ */

async function step1Partial(c: Context<AppEnv>, services: Array<{ id: string; name: string; icon: string; basePrice: number; description: string }>): Promise<HtmlEscapedString> {
  return html`
    <div id="wizard-body">
      ${progress(1)}
      <h2 class="mb-1 text-xl font-bold text-slate-900">What needs fixing?</h2>
      <p class="mb-5 text-sm text-slate-500">Pick the service that matches your problem.</p>
      <form hx-post="/api/repair/step1" hx-target="#wizard-body" hx-swap="innerHTML" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input type="hidden" name="_csrf" value="${c.get('csrfToken')}" />
        ${services.map(
          (s) => html`
            <button
              type="submit"
              name="service_id"
              value="${s.id}"
              class="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-400 hover:shadow-md"
            >
              <div class="flex items-center gap-3">
                <span class="flex h-11 w-11 items-center justify-center rounded-lg bg-indigo-50 text-2xl">${s.icon}</span>
                <div>
                  <div class="font-semibold text-slate-900">${s.name}</div>
                  <div class="text-xs text-slate-500">from ₹${Math.round(s.basePrice / 100)}</div>
                </div>
              </div>
              <p class="mt-2 text-xs leading-relaxed text-slate-500">${s.description}</p>
            </button>
          `
        )}
      </form>
    </div>
  `;
}

function modelSelectField(c: Context<AppEnv>, brand: string, model: string): Node {
  const models = brand && isDeviceBrand(brand) ? deviceModels[brand] : [];
  return html`
    <div id="model-wrap" class="mt-4">
      <label class="mb-1 block text-sm font-medium text-slate-700" for="model">Model</label>
      <select
        id="model"
        name="model"
        required
        class="w-full rounded-lg border border-slate-300 px-3 py-2.5"
        ${models.length === 0 ? 'disabled' : ''}
        x-data="{ other: false }"
      >
        ${models.length === 0
          ? html`<option value="">Select a brand first</option>`
          : html`<option value="">Select a model…</option>${models.map(
              (m) => html`<option value="${m}" ${m === model ? 'selected' : ''}>${m}</option>`
            )}`}
      </select>
      <label class="mt-3 flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" name="model_other_toggle" class="h-4 w-4 rounded border-slate-300" />
        My model isn't listed
      </label>
      <input
        type="text"
        name="model_other"
        placeholder="Type your model (e.g. iPhone 15 Pro Max)"
        class="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
      />
    </div>
  `;
}

function step2Partial(c: Context<AppEnv>, state: Partial<WizardState>, errors: Record<string, string>): Node {
  return html`
    <div id="wizard-body">
      ${progress(2)}
      <h2 class="mb-1 text-xl font-bold text-slate-900">Which device is it?</h2>
      <p class="mb-5 text-sm text-slate-500">So we keep the right parts ready before you arrive.</p>
      ${errorBox(errors.brand || errors.model || errors._)}
      <form hx-post="/api/repair/step2" hx-target="#wizard-body" hx-swap="innerHTML" class="max-w-md">
        <input type="hidden" name="_csrf" value="${c.get('csrfToken')}" />
        ${hiddenFields(state, ['service_id'])}
        <label class="mb-1 block text-sm font-medium text-slate-700" for="brand">Brand</label>
        <select
          id="brand"
          name="brand"
          required
          class="w-full rounded-lg border border-slate-300 px-3 py-2.5"
          hx-get="/api/repair/models"
          hx-target="#model-wrap"
          hx-swap="outerHTML"
          hx-include="[name='brand']"
          hx-trigger="change"
        >
          <option value="">Select a brand…</option>
          ${deviceBrands.map(
            (b) => html`<option value="${b}" ${b === state.brand ? 'selected' : ''}>${b}</option>`
          )}
        </select>
        ${fieldError(errors, 'brand')}
        ${modelSelectField(c, state.brand ?? '', state.model ?? '')}
        ${fieldError(errors, 'model')}
        <div class="mt-6 flex items-center gap-3">
          <button type="submit" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Continue
          </button>
          <button
            type="button"
            hx-post="/api/repair/step1-back"
            hx-target="#wizard-body"
            hx-swap="innerHTML"
            class="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700"
          >
            Back
          </button>
        </div>
      </form>
    </div>
  `;
}

const QUICK_ISSUES = [
  'Screen cracked / display not working',
  'Battery drains too fast',
  'Not charging / charging loose',
  'Phone fell in water',
  'Stuck on logo / not switching on',
  'Speaker or mic not working',
];

function step3Partial(c: Context<AppEnv>, state: Partial<WizardState>, errors: Record<string, string>): Node {
  return html`
    <div id="wizard-body">
      ${progress(3)}
      <h2 class="mb-1 text-xl font-bold text-slate-900">What's the problem?</h2>
      <p class="mb-5 text-sm text-slate-500">Describe the issue in your own words — tap a suggestion to add it.</p>
      ${errorBox(errors.issue || errors._)}
      <form hx-post="/api/repair/step3" hx-target="#wizard-body" hx-swap="innerHTML" class="max-w-xl">
        <input type="hidden" name="_csrf" value="${c.get('csrfToken')}" />
        ${hiddenFields(state, ['service_id', 'brand', 'model'])}
        <div class="flex flex-wrap gap-2" x-data>
          ${QUICK_ISSUES.map(
            (q) => html`
              <button
                type="button"
                class="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-100"
                x-on:click="$refs.issue.value = $refs.issue.value.trim() ? $refs.issue.value + ', ${q}' : '${q}'"
              >
                ${q}
              </button>
            `
          )}
        </div>
        <label class="mb-1 mt-4 block text-sm font-medium text-slate-700" for="issue">Issue description</label>
        <textarea
          id="issue"
          name="issue"
          x-ref="issue"
          required
          minlength="10"
          rows="5"
          placeholder="e.g. Screen cracked after a fall, touch works on half the screen…"
          class="w-full rounded-lg border border-slate-300 px-3 py-2.5"
        >${state.issue ?? ''}</textarea>
        ${fieldError(errors, 'issue')}
        <div class="mt-6 flex items-center gap-3">
          <button type="submit" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Continue
          </button>
          <button
            type="button"
            hx-post="/api/repair/step2-back"
            hx-target="#wizard-body"
            hx-swap="innerHTML"
            class="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700"
          >
            Back
          </button>
        </div>
      </form>
    </div>
  `;
}

function formatDateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y as number, (m as number) - 1, d as number));
  const day = date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return day;
}

function slotsPartialInner(c: Context<AppEnv>, state: Partial<WizardState>, date: string, slots: SlotInfo[]): Node {
  return html`
    <div id="slots-grid" class="grid grid-cols-3 gap-2 sm:grid-cols-4">
      ${slots.length === 0
        ? html`<p class="col-span-full rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">No slots on this day — try another date.</p>`
        : slots.map(
            (s) => html`
              <form
                hx-post="/api/repair/step4"
                hx-target="#wizard-body"
                hx-swap="innerHTML"
              >
                <input type="hidden" name="_csrf" value="${c.get('csrfToken')}" />
                ${hiddenFields(state, ['service_id', 'brand', 'model', 'issue'])}
                <input type="hidden" name="slot_date" value="${date}" />
                <button
                  type="submit"
                  name="slot_time"
                  value="${s.time}"
                  ${s.available ? '' : 'disabled'}
                  class="w-full rounded-lg border px-2 py-2.5 text-center text-sm font-medium ${
                    s.available
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                  }"
                >
                  <div>${s.time}</div>
                  <div class="mt-0.5 text-[10px] font-normal ${s.available ? 'text-emerald-600' : 'text-slate-400'}">
                    ${s.available ? `${s.remaining} left` : 'Full'}
                  </div>
                </button>
              </form>
            `
          )}
    </div>
  `;
}

function step4Partial(
  c: Context<AppEnv>,
  state: Partial<WizardState>,
  cfg: RepairSlotsConfig,
  errors: Record<string, string>,
  selectedDate: string,
  slots: SlotInfo[]
): Node {
  const dates = validDates(cfg);
  return html`
    <div id="wizard-body">
      ${progress(4)}
      <h2 class="mb-1 text-xl font-bold text-slate-900">Pick a drop-off slot</h2>
      <p class="mb-5 text-sm text-slate-500">Choose when you'll bring the device to ${shop.name}.</p>
      ${errorBox(errors.slot_date || errors.slot_time || errors._)}
      <div class="flex flex-wrap gap-2" id="date-chips">
        ${dates.map(
          (d) => html`
            <button
              type="button"
              hx-get="/api/repair/slots?date=${d}&service_id=${encodeURIComponent(state.service_id ?? '')}&brand=${encodeURIComponent(state.brand ?? '')}&model=${encodeURIComponent(state.model ?? '')}&issue=${encodeURIComponent((state.issue ?? '').slice(0, 200))}"
              hx-target="#slots-grid"
              hx-swap="outerHTML"
              class="date-chip rounded-full border px-4 py-2 text-sm font-medium ${
                d === selectedDate
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
              }"
            >
              ${formatDateLabel(d)}
            </button>
          `
        )}
      </div>
      <div class="mt-5">
        ${slotsPartialInner(c, state, selectedDate, slots)}
      </div>
      <div class="mt-6">
        <button
          type="button"
          hx-post="/api/repair/step3-back"
          hx-target="#wizard-body"
          hx-swap="innerHTML"
          class="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          Back
        </button>
      </div>
    </div>
  `;
}

function step5Partial(
  c: Context<AppEnv>,
  state: Partial<WizardState>,
  errors: Record<string, string>,
  prefill: { name: string; email: string }
): Node {
  return html`
    <div id="wizard-body">
      ${progress(5)}
      <h2 class="mb-1 text-xl font-bold text-slate-900">How can we reach you?</h2>
      <p class="mb-5 text-sm text-slate-500">We'll send your booking confirmation and status updates here.</p>
      ${errorBox(errors.name || errors.phone || errors.email || errors._)}
      <form hx-post="/api/repair/step5" hx-target="#wizard-body" hx-swap="innerHTML" class="max-w-md">
        <input type="hidden" name="_csrf" value="${c.get('csrfToken')}" />
        ${hiddenFields(state, ['service_id', 'brand', 'model', 'issue', 'slot_date', 'slot_time'])}
        <label class="mb-1 block text-sm font-medium text-slate-700" for="name">Full name</label>
        <input id="name" name="name" required value="${state.name ?? prefill.name}" class="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        ${fieldError(errors, 'name')}
        <label class="mb-1 mt-4 block text-sm font-medium text-slate-700" for="phone">Mobile number</label>
        <input id="phone" name="phone" required inputmode="tel" placeholder="98765 43210" value="${state.phone ?? ''}" class="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        ${fieldError(errors, 'phone')}
        <label class="mb-1 mt-4 block text-sm font-medium text-slate-700" for="email">Email (optional)</label>
        <input id="email" name="email" type="email" value="${state.email ?? prefill.email}" class="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        ${fieldError(errors, 'email')}
        <div class="mt-6 flex items-center gap-3">
          <button type="submit" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Review booking
          </button>
          <button
            type="button"
            hx-post="/api/repair/step4-back"
            hx-target="#wizard-body"
            hx-swap="innerHTML"
            class="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700"
          >
            Back
          </button>
        </div>
      </form>
    </div>
  `;
}

function reviewRow(label: string, value: string): Node {
  return (
    <div class="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-sm">
      <dt class="text-slate-500">{label}</dt>
      <dd class="text-right font-medium text-slate-900">{value}</dd>
    </div>
  );
}

function step6Partial(c: Context<AppEnv>, state: WizardState, service: { name: string; basePrice: number }): Node {
  return html`
    <div id="wizard-body">
      ${progress(6)}
      <h2 class="mb-1 text-xl font-bold text-slate-900">Review &amp; confirm</h2>
      <p class="mb-5 text-sm text-slate-500">One last look before we lock your slot.</p>
      <div class="max-w-xl rounded-xl border border-slate-200 bg-white p-5">
        <dl>
          ${reviewRow('Service', service.name)}
          ${reviewRow('Device', `${state.brand} ${state.model}`)}
          ${reviewRow('Issue', state.issue)}
          ${reviewRow('Drop-off slot', `${state.slot_date} at ${state.slot_time}`)}
          ${reviewRow('Name', state.name)}
          ${reviewRow('Phone', `+91 ${state.phone}`)}
          ${state.email ? reviewRow('Email', state.email) : ''}
          ${reviewRow('Estimated price', `₹${Math.round(service.basePrice / 100)}`)}
        </dl>
        <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-700">
          Prices are estimates — final quote after diagnosis.
        </p>
      </div>
      <form method="post" action="/api/repair/confirm" class="mt-6 flex items-center gap-3">
        <input type="hidden" name="_csrf" value="${c.get('csrfToken')}" />
        ${hiddenFields(state, ['service_id', 'brand', 'model', 'issue', 'slot_date', 'slot_time', 'name', 'phone', 'email'])}
        <button type="submit" class="rounded-lg bg-indigo-600 px-8 py-3 text-sm font-bold text-white hover:bg-indigo-700">
          Confirm booking
        </button>
        <button
          type="button"
          hx-post="/api/repair/step5-back"
          hx-target="#wizard-body"
          hx-swap="innerHTML"
          class="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          Back
        </button>
      </form>
    </div>
  `;
}

/* ------------------------------------------------------------------ */
/* Full pages                                                          */
/* ------------------------------------------------------------------ */

/* ---------------- tracking page ---------------- */

function trackPage(c: Context<AppEnv>, result?: {
  ok: boolean;
  error?: string;
  booking?: {
    bookingNumber: string;
    service: string;
    device: string;
    issue: string;
    slotDate: string;
    slotTime: string;
    status: string;
    estimatedPrice: number | null;
    finalPrice: number | null;
  };
  history?: Array<{ status: string; note: string | null; changedBy: string; createdAt: string }>;
}): Response | Promise<Response> {
  return fullPage(c, 'Track Your Repair', (
    <div class="mx-auto max-w-2xl px-4 py-10">
      <h1 class="mb-2 text-3xl font-bold text-slate-900">Track Your Repair</h1>
      <p class="mb-8 text-slate-600">Enter your booking number and the mobile number you booked with.</p>

      <form method="post" action="/repair/track" class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <input type="hidden" name="_csrf" value={c.get('csrfToken')} />
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700" for="booking_number">Booking number</label>
            <input id="booking_number" name="booking_number" required placeholder="RB-2026-00001" class="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </div>
          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700" for="phone">Mobile number</label>
            <input id="phone" name="phone" required inputmode="tel" placeholder="98765 43210" class="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </div>
        </div>
        <button type="submit" class="mt-4 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          Track status
        </button>
      </form>

      {result && !result.ok ? (
        <div class="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600" role="alert">
          {result.error ?? 'No booking found with these details.'}
        </div>
      ) : null}

      {result?.ok && result.booking ? (
        <div class="mt-6">
          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="text-xs uppercase tracking-wide text-slate-400">Booking</div>
                <div class="text-xl font-bold text-slate-900">{result.booking.bookingNumber}</div>
              </div>
              <span class={`rounded-full px-3 py-1 text-xs font-semibold ${
                result.booking.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                result.booking.status === 'delivered' ? 'bg-emerald-100 text-emerald-700' :
                'bg-indigo-100 text-indigo-700'
              }`}>
                {STATUS_LABELS[result.booking.status as keyof typeof STATUS_LABELS] ?? result.booking.status}
              </span>
            </div>
            <dl class="mt-4 text-sm">
              {reviewRow('Service', result.booking.service)}
              {reviewRow('Device', result.booking.device)}
              {reviewRow('Issue', result.booking.issue)}
              {reviewRow('Slot', `${result.booking.slotDate} at ${result.booking.slotTime}`)}
              {reviewRow('Estimate', result.booking.estimatedPrice != null ? `₹${Math.round(result.booking.estimatedPrice / 100)}` : '—')}
              {result.booking.finalPrice != null ? reviewRow('Final price', `₹${Math.round(result.booking.finalPrice / 100)}`) : ''}
            </dl>
          </div>

          <h2 class="mb-3 mt-8 text-lg font-bold text-slate-900">Status timeline</h2>
          <ol class="relative ml-3 border-l-2 border-indigo-100">
            {(result.history ?? []).map((h) => (
              <li class="relative mb-6 ml-6">
                <span class="absolute -left-[31px] top-1 h-4 w-4 rounded-full border-2 border-white bg-indigo-500"></span>
                <div class="text-sm font-semibold text-slate-900">
                  {STATUS_LABELS[h.status as keyof typeof STATUS_LABELS] ?? h.status}
                  <span class="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal text-slate-500">{h.changedBy}</span>
                </div>
                {h.note ? <p class="mt-0.5 text-xs text-slate-500">{h.note}</p> : null}
                <p class="mt-0.5 text-[11px] text-slate-400">{h.createdAt}</p>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  ), { noindex: true });
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export const repairRoutes = new Hono<AppEnv>();

repairRoutes.get('/', async (c) => {
  const db = getDb(c.env.DB);
  const services = await db
    .select()
    .from(schema.services)
    .where(eq(schema.services.isActive, true))
    .orderBy(schema.services.sortOrder);
  const user = c.get('user');

  return fullPage(c, 'Book a Repair', (
    <div class="mx-auto max-w-3xl px-4 py-10">
      <h1 class="mb-2 text-3xl font-bold text-slate-900">Book a Repair</h1>
      <p class="mb-8 text-slate-600">
        Free diagnosis · Genuine parts · Most repairs done within 24 hours.
      </p>
      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div id="wizard-body">
          {await step1Partial(c, services)}
        </div>
      </div>
      {user ? null : (
        <p class="mt-4 text-center text-sm text-slate-500">
          Bookings work without an account — but{' '}
          <a href="/account" class="font-medium text-indigo-600 hover:underline">signing in</a>{' '}
          lets you track everything under Account → My Repairs.
        </p>
      )}
    </div>
  ));
});

repairRoutes.get('/track', (c) => trackPage(c));

repairRoutes.use('/track', rateLimit({ name: 'track-lookup', limit: 10, windowSeconds: 600 }));

repairRoutes.post('/track', async (c) => {
  const body = await c.req.parseBody();
  const parsed = trackSchema.safeParse({
    booking_number: String(body.booking_number ?? ''),
    phone: String(body.phone ?? ''),
  });
  if (!parsed.success) {
    return trackPage(c, { ok: false, error: 'No booking found with these details.' });
  }
  const db = getDb(c.env.DB);
  const phone = normalizePhone(parsed.data.phone);
  const rows = await db
    .select()
    .from(schema.bookings)
    .where(and(eq(schema.bookings.bookingNumber, parsed.data.booking_number), eq(schema.bookings.guestPhone, phone)))
    .limit(1);
  const booking = rows[0];
  if (!booking) {
    return trackPage(c, { ok: false, error: 'No booking found with these details.' });
  }
  const history = await db
    .select()
    .from(schema.bookingStatusHistory)
    .where(eq(schema.bookingStatusHistory.bookingId, booking.id))
    .orderBy(schema.bookingStatusHistory.createdAt);
  const svc = booking.serviceId
    ? (await db.select().from(schema.services).where(eq(schema.services.id, booking.serviceId)).limit(1))[0]
    : undefined;

  return trackPage(c, {
    ok: true,
    booking: {
      bookingNumber: booking.bookingNumber,
      service: svc?.name ?? 'Repair service',
      device: `${booking.deviceBrand} ${booking.deviceModel}`,
      issue: booking.issueDescription,
      slotDate: booking.slotDate,
      slotTime: booking.slotTime,
      status: booking.status,
      estimatedPrice: booking.estimatedPrice,
      finalPrice: booking.finalPrice,
    },
    history: history.map((h) => ({ status: h.status, note: h.note, changedBy: h.changedBy, createdAt: h.createdAt })),
  });
});

/* ------------------------------------------------------------------ */
/* API partials (/api/repair/*)                                        */
/* ------------------------------------------------------------------ */

export const repairApiRoutes = new Hono<AppEnv>();

async function activeServices(c: Context<AppEnv>) {
  const db = getDb(c.env.DB);
  return db
    .select()
    .from(schema.services)
    .where(eq(schema.services.isActive, true))
    .orderBy(schema.services.sortOrder);
}

function loadService(c: Context<AppEnv>, id: string) {
  const db = getDb(c.env.DB);
  return db.select().from(schema.services).where(eq(schema.services.id, id)).limit(1);
}

// step1: service chosen → step 2
repairApiRoutes.post('/step1', async (c) => {
  const body = await c.req.parseBody();
  const parsed = step1Schema.safeParse(pickState(body));
  const services = await activeServices(c);
  if (!parsed.success) {
    return c.html(await step1Partial(c, services), 200);
  }
  return c.html(step2Partial(c, { service_id: parsed.data.service_id }, {}), 200);
});

repairApiRoutes.post('/step1-back', async (c) => c.html(await step1Partial(c, await activeServices(c)), 200));

// step2: brand+model → step 3
repairApiRoutes.post('/step2', async (c) => {
  const body = await c.req.parseBody();
  const raw = pickState(body);
  // "My model isn't listed" free text wins over the select
  const modelOther = typeof body.model_other === 'string' ? body.model_other.trim() : '';
  if (modelOther) raw.model = modelOther;
  const parsed = step2Schema.safeParse(raw);
  if (!parsed.success) {
    return c.html(step2Partial(c, raw, fieldErrors(parsed.error)), 200);
  }
  return c.html(step3Partial(c, parsed.data, {}), 200);
});

repairApiRoutes.post('/step2-back', async (c) => {
  const body = await c.req.parseBody();
  return c.html(step2Partial(c, pickState(body), {}), 200);
});

// step3: issue → step 4 (slot picker)
repairApiRoutes.post('/step3', async (c) => {
  const body = await c.req.parseBody();
  const parsed = step3Schema.safeParse(pickState(body));
  if (!parsed.success) {
    return c.html(step3Partial(c, pickState(body), fieldErrors(parsed.error)), 200);
  }
  const cfg = await getSlotsConfig(c);
  const dates = validDates(cfg);
  const date = dates[0] ?? shopToday();
  const slots = await getSlotAvailability(c, cfg, date);
  return c.html(step4Partial(c, parsed.data, cfg, {}, date, slots), 200);
});

repairApiRoutes.post('/step3-back', async (c) => {
  const body = await c.req.parseBody();
  return c.html(step3Partial(c, pickState(body), {}), 200);
});

// step4: slot chosen → step 5 (details)
repairApiRoutes.post('/step4', async (c) => {
  const body = await c.req.parseBody();
  const parsed = step4Schema.safeParse(pickState(body));
  if (!parsed.success) {
    const cfg = await getSlotsConfig(c);
    const dates = validDates(cfg);
    const date = dates[0] ?? shopToday();
    return c.html(step4Partial(c, pickState(body), cfg, fieldErrors(parsed.error), date, await getSlotAvailability(c, cfg, date)), 200);
  }
  const user = c.get('user');
  return c.html(step5Partial(c, parsed.data, {}, { name: user?.name ?? '', email: user?.email ?? '' }), 200);
});

repairApiRoutes.post('/step4-back', async (c) => {
  const body = await c.req.parseBody();
  const state = pickState(body);
  const cfg = await getSlotsConfig(c);
  const dates = validDates(cfg);
  const date = state.slot_date && dates.includes(state.slot_date) ? state.slot_date : (dates[0] ?? shopToday());
  return c.html(step4Partial(c, state, cfg, {}, date, await getSlotAvailability(c, cfg, date)), 200);
});

// step5: details → step 6 (review)
repairApiRoutes.post('/step5', async (c) => {
  const body = await c.req.parseBody();
  const parsed = step5Schema.safeParse(pickState(body));
  if (!parsed.success) {
    return c.html(step5Partial(c, pickState(body), fieldErrors(parsed.error), { name: '', email: '' }), 200);
  }
  const svc = (await loadService(c, parsed.data.service_id))[0];
  if (!svc) {
    return c.html(step1Partial(c, await activeServices(c)), 200);
  }
  const { model_other, email, ...rest } = parsed.data;
  return c.html(step6Partial(c, { ...EMPTY_STATE, ...rest, email: email ?? '' }, svc), 200);
});

repairApiRoutes.post('/step5-back', async (c) => {
  const body = await c.req.parseBody();
  const user = c.get('user');
  return c.html(step5Partial(c, pickState(body), {}, { name: user?.name ?? '', email: user?.email ?? '' }), 200);
});

// model options for the brand → model dependent dropdown
repairApiRoutes.get('/models', (c) => {
  const brand = c.req.query('brand') ?? '';
  const models = isDeviceBrand(brand) ? deviceModels[brand] : [];
  return c.html(modelSelectField(c, brand, ''), 200);
});

// slot grid for one date
repairApiRoutes.get('/slots', async (c) => {
  const date = c.req.query('date') ?? shopToday();
  const state: Partial<WizardState> = {
    service_id: c.req.query('service_id') ?? '',
    brand: c.req.query('brand') ?? '',
    model: c.req.query('model') ?? '',
    issue: c.req.query('issue') ?? '',
    slot_date: date,
  };
  const cfg = await getSlotsConfig(c);
  const slots = await getSlotAvailability(c, cfg, /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : shopToday());
  return c.html(slotsPartialInner(c, state, date, slots), 200);
});

// confirm: full validation + booking create (plain POST → full page)
repairApiRoutes.use('/confirm', rateLimit({ name: 'booking-confirm', limit: 5, windowSeconds: 3600 }));

repairApiRoutes.post('/confirm', async (c) => {
  const body = await c.req.parseBody();
  const parsed = confirmSchema.safeParse(pickState(body));
  const user = c.get('user');

  if (!parsed.success) {
    return fullPage(c, 'Book a Repair', (
      <div class="mx-auto max-w-3xl px-4 py-10">
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {errorBox('Please complete all steps before confirming.')}
          <a href="/repair" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Start again
          </a>
        </div>
      </div>
    ));
  }

  const data = parsed.data;
  const cfg = await getSlotsConfig(c);

  // Re-check the slot is still free — if not, back to step 4 with an error.
  if (!(await isSlotFree(c, cfg, data.slot_date, data.slot_time))) {
    const dates = validDates(cfg);
    const date = dates.includes(data.slot_date) ? data.slot_date : (dates[0] ?? shopToday());
    return fullPage(c, 'Book a Repair', (
      <div class="mx-auto max-w-3xl px-4 py-10">
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {errorBox('That slot was just filled — please pick another time.')}
          {step4Partial(c, data, cfg, {}, date, await getSlotAvailability(c, cfg, date))}
        </div>
      </div>
    ));
  }

  const svc = (await loadService(c, data.service_id))[0];
  if (!svc || !svc.isActive) {
    return fullPage(c, 'Book a Repair', (
      <div class="mx-auto max-w-3xl px-4 py-10">
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {errorBox('That service is no longer available.')}
          <a href="/repair" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Start again</a>
        </div>
      </div>
    ));
  }

  const bookingNumber = await createBooking(c, {
    serviceId: svc.id,
    deviceBrand: data.brand,
    deviceModel: data.model,
    issueDescription: data.issue,
    slotDate: data.slot_date,
    slotTime: data.slot_time,
    userId: user?.id ?? null,
    guestName: user ? null : data.name,
    guestPhone: data.phone,
    guestEmail: data.email || null,
    estimatedPrice: svc.basePrice,
  });

  const origin = new URL(c.req.url).origin;
  const trackingUrl = `${origin}/repair/track`;
  const adminUrl = `${origin}/admin/repairs`;
  const emailData = {
    bookingNumber,
    service: svc.name,
    device: `${data.brand} ${data.model}`,
    issue: data.issue,
    slot: `${data.slot_date} at ${data.slot_time}`,
    estimated: `₹${Math.round(svc.basePrice / 100)}`,
    customerName: data.name,
    trackingUrl,
  };
  if (data.email) {
    queueEmail(c, {
      to: data.email,
      subject: `${shop.name}: booking ${bookingNumber} confirmed`,
      html: bookingConfirmationEmail(emailData),
    });
    queueEmail(c, {
      to: shop.email,
      subject: `New repair booking ${bookingNumber}`,
      html: adminBookingAlertEmail({ ...emailData, trackingUrl: adminUrl }),
    });
  } else {
    queueEmail(c, {
      to: shop.email,
      subject: `New repair booking ${bookingNumber}`,
      html: adminBookingAlertEmail({ ...emailData, trackingUrl: adminUrl }),
    });
  }

  // success page
  return fullPage(c, 'Booking Confirmed', (
    <div class="mx-auto max-w-2xl px-4 py-12">
      <div class="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl">✅</div>
        <h1 class="text-2xl font-bold text-slate-900">Booking confirmed!</h1>
        <p class="mt-2 text-sm text-slate-500">Save this booking number — you'll need it to track your repair.</p>
        <div class="mt-5 inline-block rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50 px-8 py-4">
          <div class="text-xs uppercase tracking-wide text-emerald-600">Booking number</div>
          <div class="text-3xl font-black tracking-wide text-slate-900">{bookingNumber}</div>
        </div>
        <dl class="mx-auto mt-6 max-w-sm text-left text-sm">
          {reviewRow('Service', svc.name)}
          {reviewRow('Device', `${data.brand} ${data.model}`)}
          {reviewRow('Slot', `${data.slot_date} at ${data.slot_time}`)}
          {reviewRow('Estimate', `₹${Math.round(svc.basePrice / 100)}`)}
        </dl>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <a href="/repair/track" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Track your repair
          </a>
          <a href="/" class="rounded-lg border border-slate-300 px-6 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            Back to home
          </a>
        </div>
      </div>

      <div class="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 class="mb-3 text-lg font-bold text-slate-900">What happens next?</h2>
        <ol class="space-y-3 text-sm text-slate-600">
          <li class="flex gap-3"><span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">1</span>
            <span>Bring your device to <strong>{shop.address}</strong> at your booked slot.</span></li>
          <li class="flex gap-3"><span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">2</span>
            <span>Our technician runs a <strong>free diagnosis</strong> and shares the final quote before any work starts.</span></li>
          <li class="flex gap-3"><span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">3</span>
            <span>Approve the quote — repair starts. Track every step with your booking number.</span></li>
          <li class="flex gap-3"><span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">4</span>
            <span>Get an update the moment your device is <strong>ready for pickup</strong>.</span></li>
        </ol>
      </div>
    </div>
  ));
});
