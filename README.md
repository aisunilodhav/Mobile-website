# Mobile Shop — Repair Booking · E-commerce · Blog

A full-stack mobile shop platform that runs **100% on Cloudflare Workers** — no servers to manage.

| Layer      | Tech                                                    |
| ---------- | ------------------------------------------------------- |
| Runtime    | Cloudflare Workers (edge)                               |
| Framework  | [Hono](https://hono.dev) + `hono/jsx` SSR               |
| Language   | TypeScript (strict)                                     |
| Database   | Cloudflare **D1** (SQLite) + Drizzle ORM                |
| Storage    | Cloudflare **R2** (images/media)                        |
| Styling    | Tailwind CSS v4                                         |
| Build/CLI  | Wrangler v4                                             |

**Modules** — storefront & catalog, repair booking with slots + tracking, SEO blog,
customer accounts, and a premium admin panel. Storefront pages are live (SSR + SEO meta);
dynamic modules (auth, cart, checkout, admin CRUD) plug into the migrated D1 schema next.

---

## 1. Run locally

Requirements: **Node.js ≥ 20** and an npm-compatible package manager.

```bash
npm install
npm run dev          # builds CSS + starts wrangler dev on http://localhost:8787
```

Other scripts:

| Script                     | What it does                                  |
| -------------------------- | --------------------------------------------- |
| `npm run build`            | Type-check + build Tailwind CSS + vendor JS   |
| `npm run typecheck`        | TypeScript only                               |
| `npm run deploy`           | Build + `wrangler deploy`                     |
| `npm run db:generate`      | Generate SQL migrations from `drizzle/schema.ts` |
| `npm run db:migrate:local` | Apply migrations to local D1                  |
| `npm run db:migrate:remote`| Apply migrations to production D1             |
| `npm run db:seed:local`    | Seed local D1 (services, products, posts, admin) |
| `npm run db:seed:remote`   | Seed production D1                            |

> Note: local `wrangler dev` simulates D1 and R2 on your machine, so it works before
> the real Cloudflare resources exist. After you create them (below), replace the
> placeholder `database_id` in `wrangler.jsonc`.

## 2. Create the Cloudflare resources (one time)

```bash
# Login (opens the browser)
npx wrangler login

# D1 database -> copy the "database_id" it prints into wrangler.jsonc
npx wrangler d1 create mobile-shop-db

# R2 bucket for media (name must match wrangler.jsonc)
npx wrangler r2 bucket create mobile-shop-media

# KV namespace for rate limiting -> copy the "id" it prints into wrangler.jsonc
npx wrangler kv namespace create RATE_LIMIT

# Create + run the D1 tables (users, products, orders, bookings, posts, ...)
npm run db:migrate:remote

# Seed demo data: 6 repair services, 10 products, 3 blog posts, 1 admin user
npm run db:seed:remote
```

### Default admin login (seed)

| Field    | Value                     |
| -------- | ------------------------- |
| Email    | `admin@mobilehub.example` |
| Password | `Admin@2026`              |

> ⚠️ Change this password after your first login (profile settings land in a later phase).

### 📱 No computer? Run everything from your phone

Repo mein **Database Tools** workflow hai — mobile ke liye bana hai:

1. **One-time:** GitHub repo → **Settings → Secrets and variables → Actions** → do secrets add karo:
   - `CLOUDFLARE_API_TOKEN` — [dash.cloudflare.com](https://dash.cloudflare.com) → *My Profile → API Tokens → Create Token* → **Edit Cloudflare Workers** template (+ D1 Edit, Workers KV Storage Edit permissions)
   - `CLOUDFLARE_ACCOUNT_ID` — dashboard ke Workers & Pages page par sidebar mein milega
2. **Har baar:** GitHub app → repo → **Actions → Database Tools → Run workflow** ✅

Workflow khud: KV namespace bana/configure karega, `wrangler.jsonc` mein real ids daalega, migrations chalayega aur seed kar dega — sab kuch ek tap mein.

> Alternative: Cloudflare dashboard → **D1 → mobile-shop-db → Console** → `scripts/seed.sql` ka content paste karke run kar do (seed ke liye, bina kisi setup ke).

## 3. Deploy from GitHub (Cloudflare Workers Builds)

This repo is ready for Cloudflare's GitHub integration — every push builds and deploys:

1. Push this repository to GitHub (or use the existing one).
2. In the [Cloudflare dashboard](https://dash.cloudflare.com) → **Workers & Pages** →
   **Create** → **Workers** tab → **Connect to Git**.
3. Pick this repository. Use these build settings:

   | Setting           | Value                   |
   | ----------------- | ----------------------- |
   | Root directory    | `/` (repo root)         |
   | Build command     | `npm run build`         |
   | Deploy command    | `npx wrangler deploy`   |
   | Node version      | 20+ (default is fine)   |

4. Create the D1 database + R2 bucket (section 2) **before** the first deploy, and paste
   the real `database_id` into `wrangler.jsonc`.
5. Deploy 🎉 — future `git push`es to the connected branch auto-deploy.

Preview builds: every pull request gets its own preview URL automatically.

**Secrets** (payments, email, etc. — later phases):

```bash
npx wrangler secret put RAZORPAY_KEY_SECRET
```

## 4. Auth & security

- **Passwords**: PBKDF2 (Web Crypto, 100k iterations, per-user salt) — no bcrypt, pure edge.
- **Sessions**: random 256-bit tokens in D1, httpOnly + Secure + SameSite=Lax cookies (30 days).
- **CSRF**: double-submit cookie + hidden `_csrf` field on every mutating form (constant-time compare).
- **Rate limiting**: KV-based fixed-window limits on login/register (graceful fallback if KV is not configured).
- **Admin guard**: `/admin` requires `role = admin`; anonymous visitors are sent to login.
- All form input validated with Zod on the server.

## 5. Project structure

```
├── wrangler.jsonc        # Worker config: D1 + R2 + KV + static assets bindings
├── drizzle/
│   └── schema.ts         # Full D1 schema (users, products, orders, bookings, posts…)
├── migrations/           # Generated SQL migrations (wrangler d1 migrations)
├── scripts/
│   └── seed.sql          # Seed data (services, products, posts, admin user)
├── public/               # Static assets served by Cloudflare (images, favicon, built CSS)
├── src/
│   ├── index.tsx         # Worker entry — middleware, routes, 404/500
│   ├── config.ts         # Shop name, contact, branding (edit to rebrand)
│   ├── styles.css        # Tailwind entry point
│   ├── components/       # Shared layout (header/footer)
│   ├── middleware/       # auth (session/admin guard) · csrf · rate limiting (KV)
│   ├── lib/              # password (PBKDF2) · sessions · validation (Zod) · drizzle client
│   └── routes/           # home · shop · repair · blog · account · admin · api · media
└── .github/workflows/    # CI (type-check + build on every push)
```

## 6. Database (D1)

The schema in `drizzle/schema.ts` covers the full platform:

- **Auth**: `users`, `sessions`, `addresses`
- **Catalog**: `categories`, `products`, `product_images`
- **Cart & orders**: `carts`, `cart_items`, `orders`, `order_items` (Razorpay fields included)
- **Repairs**: `services`, `bookings` (slot uniqueness enforced), `booking_status_history`
- **Blog**: `posts` (SEO meta, draft/published)
- **Marketing**: `coupons`, `settings`

Change the schema → `npm run db:generate` → `npm run db:migrate:remote`.

## 7. Roadmap

- [x] **Phase 1** — Workers project, SSR storefront, Tailwind design system, D1 schema +
      migrations, R2 media serving, health checks, GitHub-ready build, **auth**
      (PBKDF2, sessions, CSRF, KV rate limiting, admin guard, seed data)
- [ ] **Phase 2** — Repair booking (public flow + tracking + admin Kanban + email)
- [ ] **Phase 3** — E-commerce (catalog from D1, cart, Razorpay checkout, orders, admin)
- [ ] **Phase 4** — Blog CMS + full SEO (sitemap, robots, JSON-LD, meta)
- [ ] **Phase 5** — User profile + addresses + dashboards + coupons + settings + polish

---

Made with ☕ for a mobile shop in Patan, Gujarat.
