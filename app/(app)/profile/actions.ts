'use server';

import { eq } from 'drizzle-orm';
import { refresh } from 'next/cache';
import { z } from 'zod';
import { userOrThrow } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';

const profileInput = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(80),
  program: z.string().trim().max(80),
  yearLevel: z.number().int().min(1).max(6).nullable(),
  bio: z.string().trim().max(500),
  humorMode: z.enum(['professional', 'chill', 'friendly', 'chaotic']),
  language: z.enum(['auto', 'en', 'tl', 'taglish']),
});

export type ProfileInput = z.infer<typeof profileInput>;

export async function saveProfile(input: ProfileInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await userOrThrow();
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form.' };
  const d = parsed.data;
  await db.update(schema.user).set({ name: d.name, updatedAt: new Date() }).where(eq(schema.user.id, user.id));
  const values = { displayName: d.name, program: d.program || null, yearLevel: d.yearLevel, bio: d.bio || null, humorMode: d.humorMode, language: d.language };
  await db.insert(schema.profile).values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: schema.profile.userId, set: { ...values, updatedAt: new Date() } });
  refresh();
  return { ok: true };
}
