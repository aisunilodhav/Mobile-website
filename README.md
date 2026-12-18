# MobileHub — Mobile Shop Platform

> Cloudflare-native repair booking + e-commerce + SEO blog platform for a mobile
> shop in Patan, Gujarat. **Phase 2 (Repair Booking) is complete and live.**
> Every section below is written to be readable by a zero-context AI agent.

---

## 1. Project Overview

**What it is:** a full storefront + operations platform for a mobile phone shop:
customers book repairs through a 6-step wizard with real slot capacity, track
repairs by booking number, and (later phases) buy products and read a blog. The
admin panel runs the repair pipeline from a drag-and-drop kanban board.

**Who runs it:** a small shop (Patan, Gujarat, India). The operator uses a
**mobile phone only** — every setup/seed/deploy step is doable from the
Cloudflare dashboard, GitHub mobile app/Actions, or the GitHub web editor.
No terminal is ever required of the operator.

**Current phase:** 2 of 5 (Repair Booking Module) — complete.

| Phase | Scope | Status |
|---|---|---|
| 1 | Project foundation: auth, admin, DB, KV rate-limit, R2 media, CI, mobile ops tooling | ✅ done |
| 2 | Repair booking: 6-step wizard, slot capacity, tracking, admin kanban, emails | ✅ done |
| 3 | E-commerce (products, cart, orders, coupons) | ⬜ future prompt |
| 4 | Blog + SEO | ⬜ future prompt |
| 5 | Profile/dashboards/coupons/settings polish | ⬜ future prompt |

**Live:** https://mobile-website.aisunil.workers.dev
**Repo:** https://github.com/aisunilodhav/Mobile-website
**Design language:** minimal, premium, mobile-first, Tailwind CSS v4, no emoji
in core UI chrome (emoji only where they aid scanning, e.g. service icons).

---

## 2. Current Status — checklist

### Phase 1 (foundation)
- [x] Hono + hono/jsx SSR Worker on Cloudflare (Pages/Workers build)
- [x] Email+password auth (PBKDF2-SHA256, 100k iterations), 30-day session cookies
- [x] Role system (`customer` / `admin`), `/admin` requires `role=admin`
- [x] D1 + Drizzle ORM (16 tables) with drizzle-kit migrations
- [x] KV-based fixed-window rate limiting on auth + lookup endpoints
- [x] R2 media bucket + `/media/:key` proxy, upload form for admins
- [x] CSRF double-submit protection on all state-changing requests
- [x] Zod validation on every server-side input, typed `strict` TypeScript (no `any`)
- [x] GitHub Actions: CI + "Database Tools" mobile workflow (migrate/seed `--remote`)
- [x] `scripts/console-setup.sql` for the Cloudflare D1 Console (mobile path)

### Phase 2 (repair booking) — Definition of Done
- [x] `tsc --noEmit` → 0 errors
- [x] `wrangler d1 migrations apply DB --local` → clean (0001 applies + preserves data)
- [x] Seed idempotent (run 2× — services/posts/products/users counts stable, no dupes)
- [x] `wrangler dev` startup → zero errors (sandbox-only `Request.cf` warning documented in §11)
- [x] Every route smoke-tested with status codes (see §9 table)
- [x] 7 e2e scenarios run and passed (see §9 "How to test")
- [x] README updated in the same commit as the code (this file)

---

## 3. Tech Stack

| Layer | Choice | Version (locked in package.json) |
|---|---|---|
| Runtime | Cloudflare Workers (via Wrangler) | wrangler ^4.175.0 |
| Web framework | Hono | ^5.0.3 |
| Rendering | hono/jsx SSR + HTMX partial swaps + Alpine.js interactivity | htmx ^2.0.11, alpine ^3.17.6 |
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) | ^7.0.2 |
| Database | Cloudflare D1 (SQLite) + Drizzle ORM | drizzle-orm ^0.45.4, drizzle-kit ^0.31.11 |
| KV store | Cloudflare KV (rate limiting) | workers-types ^5.20261216.1 |
| Object storage | Cloudflare R2 (media bucket `BUCKET`) | — |
| Validation | Zod v4 (every server input) | ^4.6.7 |
| CSS | Tailwind CSS v4 (CSS-first config in src/styles.css) | ^4.3.5 |
| Drag & drop | SortableJS (vendored, admin kanban only) | ^1.15.7 |
| Email | Resend HTTP API (`RESEND_API_KEY` secret; console-log fallback) | — |
| Passwords | PBKDF2-SHA256 (WebCrypto, 100k iterations) | — |
| CI/CD | GitHub Actions (CI + Database Tools), Workers Builds for deploy | — |

**Deliberate deviations from the phase-2 spec** (documented, intentional):
1. **SortableJS is vendored** (`public/vendor/sortable.min.js`) instead of a CDN
   `<script>` — the shop's admin must work on flaky mobile connections; the
   build copies it from `node_modules` so versions stay pinned. `build:vendor`
   does this automatically.
2. **The R2 binding is named `BUCKET`** (spec wording) — `wrangler.jsonc`,
   `env.d.ts`, `src/routes/media.tsx` and `src/routes/api.tsx` all use `BUCKET`.
3. `/login` and `/register` are friendly 302 aliases to `/account` (one page
   with both forms), satisfying the spec's route expectations.

---

## 4. Complete File Tree

```
Mobile-website/
├── .github/workflows/
│   ├── ci.yml                  # typecheck + build on every push/PR
│   └── db-tools.yml            # mobile "Database Tools" workflow: secrets preflight,
│                               #   wrangler migrate --remote + seed --remote + commit ids
├── drizzle/
│   └── schema.ts               # Drizzle source of truth: all 16 tables (see §5)
├── migrations/
│   ├── 0000_lying_medusa.sql   # initial schema (auto-generated)
│   ├── 0001_naive_killraven.sql# Phase 2 repair-table rebuild (data-preserving; hand-edited)
│   └── meta/                   # drizzle-kit snapshots (auto-generated)
├── public/
│   ├── favicon.svg             # site icon
│   ├── images/hero.jpg         # homepage hero photo
│   ├── styles.css              # built Tailwind CSS (committed so Pages build needs no node step)
│   └── vendor/
│       ├── htmx.min.js         # HTMX (vendored)
│       ├── alpine.min.js       # Alpine.js (vendored)
│       └── sortable.min.js     # SortableJS (vendored; admin kanban only)
├── scripts/
│   ├── cloudflare-setup.sh     # idempotent D1/KV discovery + wrangler.jsonc placeholder patch
│   ├── console-setup.sql       # full D1 setup to PASTE in the Cloudflare dashboard console
│   └── seed.sql                # CLI seed (users, services, products, posts, settings)
├── src/
│   ├── components/
│   │   └── layout.tsx          # <Layout> shell (header/nav/footer) + SVG icon set
│   ├── lib/
│   │   ├── booking.ts          # booking domain: statuses/transitions, RB-YYYY-NNNNN numbers,
│   │   │                       #   IST date helpers, slot config + availability, createBooking tx
│   │   ├── data.ts             # demo catalog data (Phase 1 placeholder until Phase 3 DB)
│   │   ├── db.ts               # drizzle client factory (getDb(D1Database))
│   │   ├── device-data.ts      # device brands + ≥6 models each for the wizard
│   │   ├── email.ts            # Resend sender + responsive HTML templates (3 email types)
│   │   ├── ids.ts              # cuid-style text id generator (newId())
│   │   ├── password.ts         # PBKDF2 hash/verify
│   │   ├── render.ts           # page(): wraps JSX with <!DOCTYPE html>
│   │   ├── session.ts          # session create/lookup, UserSession type
│   │   └── validation.ts       # ALL Zod schemas + normalizePhone + fieldErrors
│   ├── middleware/
│   │   ├── auth.ts             # sessionMiddleware, requireAuth, requireAdmin
│   │   ├── csrf.ts             # double-submit CSRF cookie + global POST guard
│   │   └── rateLimit.ts        # KV fixed-window limiter middleware
│   ├── routes/
│   │   ├── account.tsx         # register/login/logout, /account dashboard, /account/bookings*
│   │   ├── admin.tsx           # /admin dashboard (real repair widgets) + admin chrome
│   │   ├── admin-repairs.tsx   # kanban, list, detail, job-card, calendar, slot settings + API
│   │   ├── api.tsx             # /api/health (tables report), /api/check-email
│   │   ├── blog.tsx            # Phase 1 placeholder
│   │   ├── home.tsx            # storefront homepage
│   │   ├── media.tsx           # /media/:key → R2 (BUCKET) streaming
│   │   ├── repair.tsx          # /repair wizard + /repair/track + /api/repair/* partials
│   │   └── shop.tsx            # Phase 1 placeholder
│   ├── env.d.ts                # AppEnv + AppBindings type (DB, BUCKET, ASSETS, RATE_LIMIT…)
│   ├── index.tsx               # Worker entry: middleware order + route mounting + 404/500
│   └── styles.css              # Tailwind v4 source (@import "tailwindcss" + theme)
├── wrangler.jsonc              # bindings: ASSETS, DB, BUCKET (R2), RATE_LIMIT (KV)
├── package.json                # scripts: dev, build, typecheck, db:seed:local/remote
├── drizzle.config.ts           # drizzle-kit config (schema → migrations)
├── tsconfig.json               # strict, Bundler, hono/jsx
└── README.md                   # ← this file (single source of truth)
```

---

## 5. Database Schema

16 tables. Source of truth: `drizzle/schema.ts`. IDs: `users/products/...` use
integer autoincrement; **repair tables use text cuid-style ids** (`newId()`),
`services.id` is the deterministic `svc-<slug>`.

### users
| column | type | notes |
|---|---|---|
| id | integer PK autoincrement | |
| name | text NOT NULL | |
| email | text UNIQUE NOT NULL | login identity |
| phone | text | optional |
| password_hash | text NOT NULL | `pbkdf2$<iter>$<salt>$<hash>` (base64) |
| role | text NOT NULL default `customer` | `customer` \| `admin` |
| created_at | text NOT NULL default now | ISO string |

### sessions
| column | type | notes |
|---|---|---|
| token | text PK | random, stored in `session` httpOnly cookie |
| user_id | integer FK → users.id (cascade) | |
| expires_at | text NOT NULL | 30-day rolling |
| created_at | text NOT NULL | |
| user_agent | text | |

### services (repair catalog)
| column | type | notes |
|---|---|---|
| id | text PK | `svc-<slug>` |
| name | text NOT NULL | |
| slug | text UNIQUE NOT NULL | |
| description | text NOT NULL default '' | |
| base_price | integer NOT NULL default 0 | **paise** (₹1499 = 149900) |
| estimated_minutes | integer NOT NULL default 60 | |
| icon | text NOT NULL default '🔧' | emoji shown in wizard card |
| is_active | integer(bool) NOT NULL default true | `other-repair` deactivated by seed |
| sort_order | integer NOT NULL default 0 | wizard ordering |
| created_at | text NOT NULL default now | |

Seeded services (Phase 2 prices): Screen Replacement ₹1499, Battery ₹899,
Charging Port ₹699, Water Damage ₹1999, Software/Flashing ₹499, Diagnosis Only ₹199.

### bookings
| column | type | notes |
|---|---|---|
| id | text PK | cuid-style |
| booking_number | text UNIQUE NOT NULL | `RB-YYYY-NNNNN`, sequential per year |
| user_id | integer FK → users.id (set null) | null = guest booking |
| guest_name | text | guest bookings |
| guest_phone | text | normalized 10-digit Indian mobile (index) |
| guest_email | text | optional |
| service_id | text FK → services.id (set null) | |
| device_brand | text NOT NULL | |
| device_model | text NOT NULL | free text if "not listed" |
| issue_description | text NOT NULL | ≥10 chars |
| slot_date | text NOT NULL | `YYYY-MM-DD` (shop TZ: IST) |
| slot_time | text NOT NULL | `HH:MM` 24h |
| status | text NOT NULL default `pending` | `pending \| confirmed \| received \| diagnosing \| repairing \| ready \| delivered \| cancelled` |
| estimated_price | integer | paise — service base_price at booking time |
| final_price | integer null | paise — set by admin after diagnosis |
| admin_notes | text | internal, autosaved |
| created_at / updated_at | text NOT NULL default now | |

**Indexes:** `booking_number` UNIQUE; `(slot_date, slot_time, status)`; `guest_phone`; `user_id`.
**No unique constraint on the slot** — capacity is `settings.repair_slots.max_per_slot`
(default 2 non-cancelled bookings per slot).

### booking_status_history
| column | type | notes |
|---|---|---|
| id | text PK | |
| booking_id | text FK → bookings.id (cascade) | index |
| status | text NOT NULL | the new status |
| note | text | optional |
| changed_by | text NOT NULL default `system` | `customer \| admin \| system` |
| created_at | text NOT NULL default now | |

**Transition matrix (server-enforced in `src/lib/booking.ts`):**
`pending→confirmed|cancelled`, `confirmed→received|cancelled`,
`received→diagnosing|cancelled`, `diagnosing→repairing|ready|cancelled`,
`repairing→ready|cancelled`, `ready→delivered|cancelled`. `delivered` and
`cancelled` are terminal (delivered cannot be cancelled).

### settings
| column | type | notes |
|---|---|---|
| key | text PK | e.g. `repair_slots` |
| value | text | JSON string |

`repair_slots` value shape (validated by Zod `repairSlotsSchema`):
`{"open_days":[1,2,3,4,5,6],"start":"10:00","end":"20:00","slot_minutes":60,"max_per_slot":2,"advance_days":7}`
(`open_days` uses 0=Sunday … 6=Saturday).

### Other tables (Phase 1; drive the Phase 3/4 features)
`addresses`, `categories`, `products` (prices in paise), `product_images`,
`carts`, `cart_items`, `orders`, `order_items`, `coupons`, `posts` — see
`drizzle/schema.ts` for columns; they are unchanged in Phase 2.

**Relationships:** users 1—N sessions / bookings / posts(author) / addresses /
carts; services 1—N bookings; bookings 1—N booking_status_history;
categories 1—N products / posts; products 1—N product_images / order_items;
orders 1—N order_items; carts 1—N cart_items.

---

## 6. Routes Map

Auth legend: **public** = anyone; **user** = logged-in (any role); **admin** = `role=admin`.

### Public pages
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | public | Storefront homepage |
| GET | `/shop` | public | Shop placeholder (Phase 3) |
| GET | `/blog` | public | Blog placeholder (Phase 4) |
| GET | `/repair` | public | **Repair wizard — Step 1 (services)** |
| GET | `/repair/track` | public | Guest tracking form (noindex) |
| POST | `/repair/track` | public | Tracking lookup (rate-limited 10/10min) |
| GET | `/media/:key` | public | Serve R2 object |

### Account
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/account` | public | Sign-in / register form, or dashboard if signed in |
| GET | `/account/login`, `/account/register` | public | 302 → `/account` (friendly aliases) |
| POST | `/account/register` | public | Create customer account (rate-limited 5/10min) |
| POST | `/account/login` | public | Email+password login (rate-limited 10/10min) |
| POST | `/account/logout` | user | End session |
| GET | `/account/bookings` | user | **My Repairs list** (Phase 2) |
| GET | `/account/bookings/:id` | user | **Booking detail + timeline** (owner-only; others 404) |

### Admin pages
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/admin` | admin | Dashboard (real: Pending Repairs count, Today's Bookings) |
| GET | `/admin/repairs` | admin | **Kanban board** (SortableJS drag & drop) |
| GET | `/admin/repairs/list` | admin | Filter/search list (status, date range, q; 20/page) |
| GET | `/admin/repairs/calendar` | admin | Month grid, per-day count + click-to-expand list |
| GET | `/admin/repairs/:id` | admin | Detail: timeline, status form, final price, notes |
| GET | `/admin/repairs/:id/job-card` | admin | **Print job card** (@media print, checklist, signatures) |
| GET/POST | `/admin/settings/repair-slots` | admin | Slot config form (days, start/end, capacity…) |

### API
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | public | `{status, shop, checks:{worker,d1,r2}, tables:{found,missing}}` |
| GET | `/api/check-email?email=` | public | Registration email availability (rate-limited 30/min) |
| POST | `/api/repair/step1` | public | Wizard partial: service → device step |
| POST | `/api/repair/step2` | public | Wizard partial: brand+model → issue step |
| POST | `/api/repair/step3` | public | Wizard partial: issue → slot step |
| POST | `/api/repair/step4` | public | Wizard partial: slot → details step |
| POST | `/api/repair/step5` | public | Wizard partial: details → review step |
| POST | `/api/repair/stepN-back` | public | Wizard partial: back navigation (N=1..5) |
| GET | `/api/repair/models?brand=` | public | Model `<select>` options for a brand |
| GET | `/api/repair/slots?date=` | public | Slot grid (Available/Full, remaining counts) |
| POST | `/api/repair/confirm` | public | Create booking (Zod re-validate + slot recheck + tx; **rate-limited 5/hour/IP**; CSRF) |
| POST | `/api/admin/repairs/:id/status` | admin | Status change (transition-validated; `next` param → redirect, else card partial) |
| POST | `/api/admin/repairs/:id/notes` | admin | Admin notes autosave (HTMX) |
| POST | `/api/admin/repairs/:id/price` | admin | Set final price (₹ → paise) |

All POSTs require the CSRF token (`_csrf` form field or `X-CSRF-Token` header).

---

## 7. Environment & Bindings

### wrangler.jsonc bindings (names matter)
| Binding | Type | Purpose |
|---|---|---|
| `ASSETS` | Assets | serves `public/` before the Worker runs |
| `DB` | D1 database | main database (`mobile-shop-db`) |
| `BUCKET` | R2 bucket | media/images (`mobile-shop-media`) |
| `RATE_LIMIT` | KV namespace | rate-limit counters |

The D1/KV `id` fields are **placeholders** (`REPLACE_WITH_YOUR_D1_DATABASE_ID`,
`REPLACE_WITH_YOUR_KV_NAMESPACE_ID`) — production works via name-linking, and
the Database Tools workflow / `cloudflare-setup.sh` patch real ids automatically.

### Secrets (set via `wrangler secret put` or Workers dashboard — never commit values)
| Secret | Required? | Purpose |
|---|---|---|
| `RESEND_API_KEY` | optional | Resend API key for transactional email. **Without it (local dev) every email is logged to the console and nothing crashes.** |
| `EMAIL_FROM` | optional | From-address, e.g. `MobileHub <bookings@yourdomain.com>` (falls back to a Resend sandbox address) |

### Shop config
`src/config.ts` — shop name, phone, address, hours, currency (paise → ₹ en-IN).
Tracking/booking links in emails derive their origin from the incoming request
URL, so they work on any deployment domain automatically.

---

## 8. Setup Guide (copy-paste)

> Everything below works from a phone: GitHub web/app + Cloudflare dashboard.

### A. One-time project setup
1. **Fork/clone** `aisunilodhav/Mobile-website` on GitHub.
2. **Cloudflare:** create a D1 database (`mobile-shop-db`), a KV namespace
   (`mobile-shop`), an R2 bucket (`mobile-shop-media`) — dashboard → the
   respective sections → Create. Names must match `wrangler.jsonc`.
3. **Workers Builds:** Workers & Pages → Create → connect the GitHub repo →
   build command `npm run build` → deploy. (Do **not** run `wrangler deploy` from a phone.)
4. **Email (optional but recommended):** create a Resend key → Workers dashboard
   → your Worker → Settings → Variables and Secrets → add `RESEND_API_KEY`
   (secret) and optionally `EMAIL_FROM` (plain/text).

### B. Database — mobile paths (pick one)
**Path 1 — Cloudflare D1 Console (easiest):**
1. Dashboard → D1 → `mobile-shop-db` → Console.
2. Paste the *entire* contents of `scripts/console-setup.sql` → Execute
   (safe to run twice). Done — schema + seed in one paste.
   If you already ran an older version and only need the Phase 2 repair
   tables, use `scripts/phase2-upgrade.sql` instead (short, mobile-safe
   blocks; drops + recreates the 3 repair tables and reseeds them).

**Path 2 — GitHub "Database Tools" workflow:**
1. Repo → Settings → Secrets → Actions → add `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`.
2. Actions tab → "Database Tools" → Run workflow → it applies
   `migrations/*` + `scripts/seed.sql` remotely and commits the schema id.

### C. Local development (for AI agents / developers)
```bash
npm install
npm run build          # typecheck + tailwind + vendor copies
npx wrangler d1 migrations apply DB --local
npm run db:seed:local
npm run dev            # http://localhost:8787
```

### D. Seed script (idempotent)
`scripts/seed.sql` upserts services by slug and inserts posts/products/settings
with `INSERT OR IGNORE` — running it twice never duplicates rows. Admin login:
`admin@mobilehub.example` / `Admin@2026` (registration always creates
`role=customer`; promote yourself with
`UPDATE users SET role='admin' WHERE email='you@example.com';` in the D1 console).

---

## 9. How to Test Each Feature

### Smoke status table (verified on `wrangler dev`)
| Route | Expected | Result |
|---|---|---|
| `/` `/shop` `/blog` `/repair` `/repair/track` `/account` | 200 | ✅ 200 |
| `/account/login` `/account/register` | 302 → `/account` | ✅ 302 |
| `/account/bookings` (guest) | 302 → `/account` | ✅ 302 |
| `/account/bookings` (user) | 200 list | ✅ 200 |
| `/account/bookings/:id` (owner) | 200 detail | ✅ 200 |
| `/account/bookings/:id` (not owner) | 404 | ✅ 404 |
| `/admin` (guest) | 302 → login | ✅ 302 |
| `/admin` (admin) | 200 dashboard | ✅ 200 |
| `/admin/repairs` | 200 kanban | ✅ 200 |
| `/admin/repairs/list` `/admin/repairs/calendar` | 200 | ✅ 200 |
| `/admin/repairs/:id` `/admin/repairs/:id/job-card` | 200 | ✅ 200 |
| `/admin/settings/repair-slots` GET/POST | 200 / 302 | ✅ |
| `/api/health` | 200 | ✅ 200 |
| `/api/repair/models?brand=Samsung` `/api/repair/slots?date=…` | 200 partials | ✅ 200 |
| `/media/hero.jpg` (empty bucket) | 404 | ✅ 404 |
| `/nope` | 404 | ✅ 404 |

### Phase 2 e2e scenarios (all run, all passed)
1. **Guest books via all 6 wizard steps → booking number.**
   Walked POST `/api/repair/step1..step5` (each returns the next step's HTML:
   device → issue → slots → details → review) then `POST /api/repair/confirm`
   → success page with **RB-2026-00001**. Confirmation + admin alert emails
   logged to console (local, no Resend key).
2. **Slot shows Full after `max_per_slot`.**
   Booked 2026-12-19 10:00 twice (max_per_slot=2) → `/api/repair/slots` shows
   `Full` + disabled button for 10:00, `2 left` for the rest; a third booking
   → "That slot was just filled — please pick another time."
3. **Guest tracks via `/repair/track`.**
   `RB-2026-00001` + the (normalized) phone → full timeline ("Booking created",
   "Confirmed"…); wrong phone → generic "No booking found with these details."
4. **Logged-in user sees `/account/bookings`.**
   Booked while signed in (RB-2026-00003) → appears under My Repairs with the
   detail page showing service/device/price/timeline; guests are redirected.
5. **Admin kanban drag → status updates + history row + email.**
   `POST /api/admin/repairs/:id/status` (status=confirmed) → 200 card partial;
   `booking_status_history` got `changed_by='admin', note='Customer confirmed on call'`;
   console logged `MobileHub: RB-2026-00001 is now Confirmed`. The kanban JS
   sends exactly this request on card drop and reverts + toasts on failure.
6. **Invalid transition rejected.**
   `pending → delivered` → `400 {"error":"Invalid transition: Pending → Delivered"}`.
7. **Job card prints.**
   `/admin/repairs/:id/job-card` → print-optimized page: "Diagnosed ☐ Parts
   ordered ☐ Repaired ☐ QC tested ☐", technician + customer signature lines,
   shop details, `@media print` hides the Print button.
8. **Rate limiter blocks after threshold.**
   `POST /api/repair/confirm` → 6th request in an hour → **429** "Too many
   requests"; `POST /repair/track` → 11th lookup in 10 min → **429**.

### Manual mobile checks
- Open `/repair` on a phone: wizard is one-thumb friendly; model dropdown
  populates per brand; "My model isn't listed" free text works.
- Admin kanban drag works with touch (SortableJS touch support).
- Job card page's "🖨 Print" opens the browser print dialog.

---

## 10. Changelog

### 2026-12-18 — Phase 2: repair booking module
**Why:** the shop's core business is repairs; Phase 1 only had a placeholder
page. This phase turns `/repair` into the actual booking pipeline.
- Rebuilt `services`/`bookings`/`booking_status_history` per spec (text ids,
  `guest_*` fields, `changed_by`, slot-capacity instead of slot-uniqueness) via
  migration `0001_naive_killraven.sql` — a controlled table-rebuild that
  preserves rows (verified with node:sqlite legacy-row test before shipping).
- 6-step booking wizard (SSR + HTMX partials, hidden-input state, Zod
  re-validation at every step + confirm), brand→model dependent dropdown,
  quick-issue chips, IST date chips + live slot grid (Available/Full/`N left`,
  past times disabled), guest + logged-in booking, sequential `RB-YYYY-NNNNN`
  numbers with retry, slot re-check at confirm (full → back to step 4).
- Guest tracking (`/repair/track`, noindex, generic errors, rate-limited) and
  owner-only `/account/bookings` + detail timelines.
- Email layer (`src/lib/email.ts`): Resend via `RESEND_API_KEY`, console-log
  fallback when unset, `waitUntil` fire-and-forget, shared responsive
  template; 3 mails — booking confirmation, status change (every admin
  change), admin alert.
- Admin repair suite: SortableJS kanban (server-enforced transitions, drag
  revert + toast on failure), filter/search list with pagination, detail page
  (status form, final price, notes autosave), print-optimized job card,
  month calendar, friendly repair-slot settings form; dashboard widgets now
  show **real** Pending Repairs + Today's Bookings.
- Renamed R2 binding `R2` → `BUCKET` (spec alignment); added `/login` +
  `/register` 302 aliases; seeded 6 services at Phase-2 prices (₹199–₹1999)
  and the default `repair_slots` setting.
- Vendored SortableJS (`public/vendor/sortable.min.js`, copied by
  `build:vendor`) — offline-safe deviation from the CDN note in the spec.

### 2026-12-18 — Phase 1: project foundation
**Why:** nothing could be built before a deployable, authenticated skeleton
existed — and the operator is phone-only, so mobile ops tooling was part of
the foundation, not an afterthought.
- Hono SSR Worker, Tailwind v4, strict TS, hono/jsx Layout + pages.
- Auth (PBKDF2 sessions, roles), CSRF double-submit, KV rate limiting.
- D1 + Drizzle (16 tables), drizzle-kit migrations, seed scripts.
- R2 media upload/proxy, `/api/health` with `tables:{found,missing}`.
- CI + "Database Tools" GitHub workflow (mobile migrate/seed),
  `scripts/console-setup.sql` for the D1 console path.

---

## 11. Known Issues / Next Steps

**Known issues**
- **After deploying Phase 2 to an existing database, `/repair` and the admin
  repair pages throw 500 ("no such column: icon") until the repair tables are
  upgraded** — the deployed code expects the Phase 2 columns
  (`services.icon/sort_order/created_at`, `bookings.guest_*`, …). Fix by
  pasting `scripts/phase2-upgrade.sql` (or `scripts/console-setup.sql`) into
  the D1 console. Verified symptom + fix on production 2026-12-18.
- Sandbox-only: `wrangler dev` logs `Unable to fetch the Request.cf object` and
  a TLS error for it — this is the sandbox's blocked network, not an app bug;
  production fetches `Request.cf` normally.
- Local email is console-logged until `RESEND_API_KEY` is set; real sending
  needs a verified domain in Resend (otherwise use Resend's sandbox sender).
- Booking numbers use a COUNT-based allocator with retry on UNIQUE conflicts —
  correct under normal load; a settings-counter allocator can replace it if the
  shop ever takes hundreds of simultaneous bookings.
- The wizard's HTMX partials assume JS/HTMX for step-to-step navigation; the
  confirm step and all critical validation are plain form POSTs (server-side),
  so the booking is still safe without JS.

**Next steps (per the phase plan — each arrives as its own prompt)**
- Phase 3: e-commerce — real products/orders/coupons wiring the existing tables.
- Phase 4: blog + SEO (posts table + meta fields are already in place).
- Phase 5: profile/dashboards/coupons/settings polish.
- Add "My Repairs" link to the account dashboard nav (Phase 5 revisit).
- Optional: WhatsApp/SMS notifications alongside email.
