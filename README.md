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
| `npm run build`            | Type-check + build Tailwind CSS               |
| `npm run typecheck`        | TypeScript only                               |
| `npm run deploy`           | Build + `wrangler deploy`                     |
| `npm run db:generate`      | Generate SQL migrations from `drizzle/schema.ts` |
| `npm run db:migrate:local` | Apply migrations to local D1                  |
| `npm run db:migrate:remote`| Apply migrations to production D1             |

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

# Create + run the D1 tables (users, products, orders, bookings, posts, ...)
npm run db:migrate:remote
```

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

## 4. Project structure

```
├── wrangler.jsonc        # Worker config: D1 + R2 + static assets bindings
├── drizzle/
│   └── schema.ts         # Full D1 schema (users, products, orders, bookings, posts…)
├── migrations/           # Generated SQL migrations (wrangler d1 migrations)
├── public/               # Static assets served by Cloudflare (images, favicon, built CSS)
├── src/
│   ├── index.tsx         # Worker entry — routes, middleware, 404/500
│   ├── config.ts         # Shop name, contact, branding (edit to rebrand)
│   ├── styles.css        # Tailwind entry point
│   ├── components/       # Shared layout (header/footer)
│   ├── lib/              # render helper, drizzle client, demo data
│   └── routes/           # home · shop · repair · blog · account · admin · api · media
└── .github/workflows/    # CI (type-check + build on every push)
```

## 5. Database (D1)

The schema in `drizzle/schema.ts` covers the full platform:

- **Auth**: `users`, `sessions`, `addresses`
- **Catalog**: `categories`, `products`, `product_images`
- **Cart & orders**: `carts`, `cart_items`, `orders`, `order_items` (Razorpay fields included)
- **Repairs**: `services`, `bookings` (slot uniqueness enforced), `booking_status_history`
- **Blog**: `posts` (SEO meta, draft/published)
- **Marketing**: `coupons`, `settings`

Change the schema → `npm run db:generate` → `npm run db:migrate:remote`.

## 6. Roadmap

- [x] **Phase 1** — Workers project, SSR storefront, Tailwind design system, D1 schema +
      migrations, R2 media serving, health checks, GitHub-ready build
- [ ] **Phase 2** — Auth (sessions, roles), product CRUD + admin, catalog from D1
- [ ] **Phase 3** — Cart, checkout, Razorpay payments, order management
- [ ] **Phase 4** — Repair booking flow + admin Kanban + tracking + email notifications
- [ ] **Phase 5** — Blog CMS, coupons, settings, SEO polish

---

Made with ☕ for a mobile shop in Patan, Gujarat.
