'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { userOrThrow } from '@/lib/auth/session';
import { submitChallenge } from '@/services/practice';

const input = z.object({ slug: z.string().max(120), code: z.string().max(50_000), passed: z.number().int().min(0).max(100) });

export async function submitChallengeAction(slug: string, code: string, passed: number) {
  const user = await userOrThrow();
  const parsed = input.safeParse({ slug, code, passed });
  if (!parsed.success) return { ok: false as const, error: 'Invalid submission.' };
  const r = await submitChallenge(user.id, parsed.data.slug, parsed.data.code, parsed.data.passed);
  if (r.ok && r.solved) refresh();
  return r;
}
