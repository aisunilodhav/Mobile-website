/**
 * Repair-booking domain logic: statuses + transitions, sequential booking
 * numbers (RB-YYYY-NNNNN), slot configuration (settings.repair_slots) and
 * slot availability. Shop timezone is IST (Asia/Kolkata, fixed UTC+5:30).
 */
import type { Context } from 'hono';
import { and, count, eq, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from './db';
import { newId } from './ids';

/* ---------------- statuses & transitions ---------------- */

export const BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'received',
  'diagnosing',
  'repairing',
  'ready',
  'delivered',
  'cancelled',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  received: 'Received',
  diagnosing: 'Diagnosing',
  repairing: 'Repairing',
  ready: 'Ready for pickup',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

/** Server-side transition matrix. delivered/cancelled are terminal. */
export const STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['received', 'cancelled'],
  received: ['diagnosing', 'cancelled'],
  diagnosing: ['repairing', 'ready', 'cancelled'],
  repairing: ['ready', 'cancelled'],
  ready: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function isBookingStatus(value: string): value is BookingStatus {
  return (BOOKING_STATUSES as readonly string[]).includes(value);
}

/* ---------------- booking numbers (RB-YYYY-NNNNN) ---------------- */

export function formatBookingNumber(year: number, seq: number): string {
  return `RB-${year}-${String(seq).padStart(5, '0')}`;
}

export async function nextBookingNumber(c: Context<AppEnv>): Promise<string> {
  const db = getDb(c.env.DB);
  const year = shopYear();
  const rows = await db
    .select({ n: count() })
    .from(schema.bookings)
    .where(sql`${schema.bookings.bookingNumber} LIKE ${`RB-${year}-%`}`);
  return formatBookingNumber(year, (rows[0]?.n ?? 0) + 1);
}

/* ---------------- shop timezone helpers (IST = UTC+5:30) ---------------- */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istNow(): Date {
  return new Date(Date.now() + IST_OFFSET_MS);
}

export function shopToday(): string {
  return istNow().toISOString().slice(0, 10);
}

export function shopYear(): number {
  return Number(shopToday().slice(0, 4));
}

function shopCurrentMinutes(): number {
  const d = istNow();
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Day of week (0=Sun) for a YYYY-MM-DD string — timezone independent. */
export function dayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y as number, (m as number) - 1, d as number)).getUTCDay();
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y as number, (m as number) - 1, d as number));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/* ---------------- slot configuration ---------------- */

export const repairSlotsSchema = z.object({
  open_days: z.array(z.number().int().min(0).max(6)).min(1, 'At least one open day'),
  start: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
  end: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
  slot_minutes: z.number().int().min(15).max(240),
  max_per_slot: z.number().int().min(1).max(20),
  advance_days: z.number().int().min(1).max(60),
});

export type RepairSlotsConfig = z.infer<typeof repairSlotsSchema>;

export const DEFAULT_SLOTS: RepairSlotsConfig = {
  open_days: [1, 2, 3, 4, 5, 6],
  start: '10:00',
  end: '20:00',
  slot_minutes: 60,
  max_per_slot: 2,
  advance_days: 7,
};

export async function getSlotsConfig(c: Context<AppEnv>): Promise<RepairSlotsConfig> {
  try {
    const db = getDb(c.env.DB);
    const rows = await db
      .select({ value: schema.settings.value })
      .from(schema.settings)
      .where(eq(schema.settings.key, 'repair_slots'))
      .limit(1);
    const raw = rows[0]?.value;
    if (raw) {
      const parsed = repairSlotsSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    }
  } catch {
    // fall through to defaults
  }
  return DEFAULT_SLOTS;
}

export async function saveSlotsConfig(c: Context<AppEnv>, cfg: RepairSlotsConfig): Promise<void> {
  const db = getDb(c.env.DB);
  await db
    .insert(schema.settings)
    .values({ key: 'repair_slots', value: JSON.stringify(cfg) })
    .onConflictDoUpdate({
      target: schema.settings.key,
      set: { value: JSON.stringify(cfg) },
    });
}

/* ---------------- slots & availability ---------------- */

export type SlotInfo = { time: string; remaining: number; available: boolean; past: boolean };

/** All time slots for a date, before availability/past filtering. */
export function generateTimeSlots(cfg: RepairSlotsConfig, dateStr: string): string[] {
  const out: string[] = [];
  const start = timeToMinutes(cfg.start);
  const end = timeToMinutes(cfg.end);
  for (let t = start; t + cfg.slot_minutes <= end; t += cfg.slot_minutes) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return out;
}

/** Valid bookable dates (open days only) from today up to advance_days. */
export function validDates(cfg: RepairSlotsConfig): string[] {
  const today = shopToday();
  const out: string[] = [];
  for (let i = 0; i <= cfg.advance_days; i++) {
    const date = addDays(today, i);
    if (cfg.open_days.includes(dayOfWeek(date))) out.push(date);
  }
  return out;
}

export async function getSlotAvailability(
  c: Context<AppEnv>,
  cfg: RepairSlotsConfig,
  dateStr: string
): Promise<SlotInfo[]> {
  const db = getDb(c.env.DB);
  const isToday = dateStr === shopToday();
  const nowMinutes = shopCurrentMinutes();

  const counts = await db
    .select({ time: schema.bookings.slotTime, n: count() })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.slotDate, dateStr), ne(schema.bookings.status, 'cancelled')))
    .groupBy(schema.bookings.slotTime);
  const booked = new Map(counts.map((r) => [r.time, r.n]));

  return generateTimeSlots(cfg, dateStr).map((time) => {
    const used = booked.get(time) ?? 0;
    const remaining = Math.max(0, cfg.max_per_slot - used);
    const past = isToday && timeToMinutes(time) < nowMinutes + 30; // 30-min buffer
    return { time, remaining, available: remaining > 0 && !past, past };
  });
}

export async function isSlotFree(
  c: Context<AppEnv>,
  cfg: RepairSlotsConfig,
  dateStr: string,
  timeStr: string
): Promise<boolean> {
  const slots = await getSlotAvailability(c, cfg, dateStr);
  return slots.some((s) => s.time === timeStr && s.available);
}

/* ---------------- booking create (transactional) ---------------- */

export type CreateBookingInput = {
  serviceId: string;
  deviceBrand: string;
  deviceModel: string;
  issueDescription: string;
  slotDate: string;
  slotTime: string;
  userId: number | null;
  guestName: string | null;
  guestPhone: string | null;
  guestEmail: string | null;
  estimatedPrice: number | null;
};

/**
 * Inserts the booking + first history row in one D1 transaction.
 * Retries with a fresh number on the (rare) booking-number race.
 * Returns the created booking number.
 */
export async function createBooking(c: Context<AppEnv>, input: CreateBookingInput): Promise<string> {
  const db = getDb(c.env.DB);
  const year = shopYear();

  for (let attempt = 0; attempt < 3; attempt++) {
    const number = await nextBookingNumber(c);
    const id = newId();
    const now = new Date().toISOString();
    try {
      await db.batch([
        db.insert(schema.bookings).values({
          id,
          bookingNumber: number,
          userId: input.userId,
          guestName: input.guestName,
          guestPhone: input.guestPhone,
          guestEmail: input.guestEmail,
          serviceId: input.serviceId,
          deviceBrand: input.deviceBrand,
          deviceModel: input.deviceModel,
          issueDescription: input.issueDescription,
          slotDate: input.slotDate,
          slotTime: input.slotTime,
          status: 'pending',
          estimatedPrice: input.estimatedPrice,
          createdAt: now,
          updatedAt: now,
        }),
        db.insert(schema.bookingStatusHistory).values({
          id: newId(),
          bookingId: id,
          status: 'pending',
          note: 'Booking created',
          changedBy: 'customer',
          createdAt: now,
        }),
      ]);
      return number;
    } catch (err) {
      const msg = String(err);
      if (msg.includes('UNIQUE') && attempt < 2) continue; // number race — retry
      throw err;
    }
  }
  throw new Error('Could not allocate a booking number');
}

export function bookingSlotLabel(slotDate: string, slotTime: string): string {
  return `${slotDate} at ${slotTime}`;
}
