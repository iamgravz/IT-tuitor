import { cache } from 'react';
import { getCurrentUser } from '@/lib/auth/session';
import { levelFromXp } from '@/lib/gamification';
import { currentStreak, xpTotal } from '@/services/gamification';
import { UserMenuClient, type UserMenuVariant } from './user-menu-client';

/** One read per request, however many places show the numbers. */
const userStats = cache(async (userId: string) => {
  const [xp, streak] = await Promise.all([xpTotal(userId), currentStreak(userId)]);
  return { xp, streak: streak.current, level: levelFromXp(xp).level };
});

/** Server part: reads the session and the student's numbers. */
export async function UserMenu({ variant }: { variant: UserMenuVariant }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const stats = await userStats(user.id);
  return <UserMenuClient variant={variant} name={user.name} email={user.email} image={user.image} {...stats} />;
}
