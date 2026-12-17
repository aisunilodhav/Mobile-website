import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../../drizzle/schema';

/**
 * Drizzle client bound to the D1 database.
 * Usage:  const db = getDb(c.env.DB); await db.select().from(schema.products);
 */
export function getDb(db: D1Database) {
  return drizzle(db, { schema });
}

export { schema };
