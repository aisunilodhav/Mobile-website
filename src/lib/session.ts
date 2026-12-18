/**
 * Session management — random 256-bit tokens stored in D1,
 * delivered via an httpOnly secure cookie.
 */
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { and, eq, gt, lt } from 'drizzle-orm';
import { getDb, schema } from './db';

export const SESSION_COOKIE = 'session';
const SESSION_DAYS = 30;

export function sessionCookieOptions() {
  return {
    path: '/',
    httpOnly: true,
    secure: true,
    sameSite: 'Lax' as const,
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return hex;
}

/** Creates a session row and sets the cookie. Returns nothing. */
export async function createSession(c: Context<AppEnv>, userId: number): Promise<void> {
  const db = getDb(c.env.DB);
  const now = new Date();
  const token = randomToken();

  await db.insert(schema.sessions).values({
    id: crypto.randomUUID(),
    userId,
    token,
    expiresAt: new Date(now.getTime() + SESSION_DAYS * 86_400_000).toISOString(),
    createdAt: now.toISOString(),
  });

  // Housekeeping: drop expired sessions for this user.
  await db
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), lt(schema.sessions.expiresAt, now.toISOString())))
    .then(() => undefined)
    .catch(() => undefined);

  setCookie(c, SESSION_COOKIE, token, sessionCookieOptions());
}

/** Looks up the user behind a session token, or null. */
export async function getSessionUser(c: Context<AppEnv>, token: string): Promise<SessionUser | null> {
  const db = getDb(c.env.DB);
  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      role: schema.users.role,
      createdAt: schema.users.createdAt,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(
      and(
        eq(schema.sessions.token, token),
        gt(schema.sessions.expiresAt, new Date().toISOString())
      )
    )
    .limit(1);

  return rows[0] ?? null;
}

/** Destroys the session row and clears the cookie. */
export async function destroySession(c: Context<AppEnv>): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    try {
      const db = getDb(c.env.DB);
      await db.delete(schema.sessions).where(eq(schema.sessions.token, token));
    } catch {
      // If the DB is unreachable we still clear the cookie below.
    }
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}

/**
 * Validates a post-login redirect target. Only same-site absolute paths
 * ("…"), never protocol-relative ("//evil.com") or absolute URLs.
 */
export function safeNextPath(raw: string | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}
