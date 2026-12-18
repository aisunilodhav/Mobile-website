/**
 * Global types for Cloudflare Worker bindings (declared in wrangler.jsonc).
 */

interface AppBindings {
  /** Cloudflare D1 (SQLite) database. */
  DB: D1Database;
  /** Cloudflare R2 bucket for media/images. */
  R2: R2Bucket;
  /** Static assets from /public (served before the Worker runs). */
  ASSETS: Fetcher;
}

type AppEnv = { Bindings: AppBindings };
