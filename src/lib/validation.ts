import { z } from 'zod';

const trimmedEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(120, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name is too long'),
  email: trimmedEmail,
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9 \-]{8,14}$/, 'Enter a valid phone number'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password is too long'),
});

export const loginSchema = z.object({
  email: trimmedEmail,
  password: z.string().min(1, 'Password is required').max(128),
});

export const emailQuerySchema = z.object({
  email: trimmedEmail,
});

/** Flatten a ZodError into a field -> message map. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/* ---------------- phone (Indian mobile) ---------------- */

/** Normalizes to a 10-digit Indian mobile number (drops +91/0 prefixes). */
export function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .pipe(
    z
      .string()
      .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
  );

/* ---------------- repair booking ---------------- */

export const bookingNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^RB-\d{4}-\d{5}$/, 'Booking number looks like RB-2026-00001');

export const slotDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date');

export const slotTimeSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Invalid time');

export const step1Schema = z.object({
  service_id: z.string().min(1, 'Select a service'),
});

export const step2Schema = z.object({
  service_id: z.string().min(1),
  brand: z.string().trim().min(2, 'Select a brand').max(40),
  model: z.string().trim().min(1, 'Select a model').max(60),
  model_other: z.string().trim().max(60).optional(),
});

export const step3Schema = step2Schema.extend({
  issue: z.string().trim().min(10, 'Please describe the issue (at least 10 characters)').max(1000),
});

export const step4Schema = step3Schema.extend({
  slot_date: slotDateSchema,
  slot_time: slotTimeSchema,
});

export const step5Schema = step4Schema.extend({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .pipe(z.email('Enter a valid email'))
    .or(z.literal(''))
    .optional(),
});

export const confirmSchema = step5Schema;

export const trackSchema = z.object({
  booking_number: bookingNumberSchema,
  phone: phoneSchema,
});

export const adminStatusSchema = z.object({
  status: z.enum([
    'pending',
    'confirmed',
    'received',
    'diagnosing',
    'repairing',
    'ready',
    'delivered',
    'cancelled',
  ]),
  note: z.string().trim().max(500).optional(),
});

export const adminNotesSchema = z.object({
  admin_notes: z.string().trim().max(2000),
});

export const adminPriceSchema = z.object({
  final_price: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid price in ₹')
    .transform((v) => Math.round(Number(v) * 100)),
});

export const repairSlotsFormSchema = z.object({
  open_days: z.array(z.coerce.number().int().min(0).max(6)).min(1, 'At least one open day'),
  start: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
  end: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
  slot_minutes: z.coerce.number().int().min(15).max(240),
  max_per_slot: z.coerce.number().int().min(1).max(20),
  advance_days: z.coerce.number().int().min(1).max(60),
});
