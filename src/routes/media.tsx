import { Hono } from 'hono';

export const mediaRoutes = new Hono<AppEnv>();

/**
 * GET /media/:key — serves files from the R2 media bucket with long-lived cache
 * headers, e.g.  /media/products/1/hero.jpg
 *
 * Uploads (admin panel, next phase) write to the same keys.
 */
mediaRoutes.get('/*', async (c) => {
  const key = c.req.path.replace(/^\/media\//, '');
  if (!key) return c.notFound();

  const object = await c.env.BUCKET.get(key);
  if (!object) return c.notFound();

  const headers = new Headers();
  headers.set(
    'Content-Type',
    object.httpMetadata?.contentType ?? 'application/octet-stream'
  );
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', object.httpEtag);
  if (object.uploaded) {
    headers.set('Last-Modified', object.uploaded.toUTCString());
  }

  return new Response(object.body, { status: 200, headers });
});
