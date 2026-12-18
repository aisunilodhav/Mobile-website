/**
 * Global types for Cloudflare Worker bindings (declared in wrangler.jsonc)
 * and per-request context variables.
 */

interface AppBindings {
  /** Cloudflare D1 (SQLite) database. */
  DB: D1Database;
  /** Cloudflare R2 bucket for media/images. */
  BUCKET: R2Bucket;
  /** Static assets from /public (served before the Worker runs). */
  ASSETS: Fetcher;
  /** Cloudflare KV namespace for rate limiting. */
  RATE_LIMIT: KVNamespace;
  /** Resend API key (wrangler secret) — optional until configured. */
  RESEND_API_KEY?: string;
  /** Sender address for transactional email (wrangler secret). */
  EMAIL_FROM?: string;
}

/** The logged-in user attached to a request by the session middleware. */
interface SessionUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin';
  createdAt: string;
}

type AppEnv = {
  Bindings: AppBindings;
  Variables: {
    user: SessionUser | null;
    csrfToken: string;
  };
};
