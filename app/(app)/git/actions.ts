'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { userOrThrow } from '@/lib/auth/session';
import { awardXp } from '@/services/gamification';
import { GIT_STEP_LABELS, GIT_STEPS } from '@/services/git-lab';

/** XP for a Git lab step, once per step. The "Git lab" badge checks for these. */
export async function completeGitStep(step: string) {
  const user = await userOrThrow();
  const s = z.enum(GIT_STEPS).parse(step);
  const r = await awardXp(user.id, 25, `Git lab: ${GIT_STEP_LABELS[s]}`, { type: 'git_lab', id: s });
  if (r.awarded) refresh();
  return r;
}
