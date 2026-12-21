import { desc, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';
import { NotificationsClient, type Notice } from './notifications-client';

/** Recent XP and badges. Nothing is invented: every notice is a row the student earned. */
export async function Notifications() {
  const user = await getCurrentUser();
  if (!user) return null;
  const [xp, badges] = await Promise.all([
    db.select({ id: schema.xpTransaction.id, amount: schema.xpTransaction.amount, reason: schema.xpTransaction.reason, at: schema.xpTransaction.createdAt })
      .from(schema.xpTransaction).where(eq(schema.xpTransaction.userId, user.id))
      .orderBy(desc(schema.xpTransaction.createdAt)).limit(8),
    db.select({ slug: schema.badge.slug, name: schema.badge.name, at: schema.userBadge.earnedAt })
      .from(schema.userBadge).innerJoin(schema.badge, eq(schema.badge.id, schema.userBadge.badgeId))
      .where(eq(schema.userBadge.userId, user.id))
      .orderBy(desc(schema.userBadge.earnedAt)).limit(4),
  ]);
  const notices: Notice[] = [
    ...badges.map((b) => ({ id: `b-${b.slug}`, kind: 'badge' as const, text: `Badge unlocked: ${b.name}`, at: b.at.toISOString() })),
    ...xp.map((x) => ({ id: `x-${x.id}`, kind: 'xp' as const, text: `+${x.amount} XP · ${x.reason}`, at: x.at.toISOString() })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
  return <NotificationsClient notices={notices} />;
}
