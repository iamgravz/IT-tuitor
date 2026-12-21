import { z } from 'zod';

// Shared by the forms (instant feedback) and the server (Better Auth validates again).

export const email = z.string().trim().toLowerCase().email('Enter a valid email address.');
export const password = z.string().min(8, 'Use at least 8 characters.').max(128, 'Use at most 128 characters.');

export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.') });

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80),
  email,
  password,
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { message: 'The passwords do not match.', path: ['confirm'] });

export const forgotSchema = z.object({ email });

export const resetSchema = z.object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'The passwords do not match.', path: ['confirm'] });

/** Field errors for a form: { email: 'Enter a valid email address.' } */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    out[key] ??= issue.message;
  }
  return out;
}
