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
