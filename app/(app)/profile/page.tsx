import { eq } from 'drizzle-orm';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ProfileForm, PasswordForm } from '@/components/profile/profile-form';
import { Page, PageHeader, Panel } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';
import { overview } from '@/services/progress';

export const metadata: Metadata = { title: 'Profile' };

export default function ProfilePage() {
  return (
    <Page width="narrow">
      <Suspense fallback={<div className="space-y-4"><Skeleton className="h-10 w-60" /><Skeleton className="h-96" /></div>}>
        <Body />
      </Suspense>
    </Page>
  );
}

async function Body() {
  const user = await requireUser();
  const [[p], ov] = await Promise.all([
    db.select().from(schema.profile).where(eq(schema.profile.userId, user.id)),
    overview(user.id),
  ]);
  return (
    <>
      <PageHeader eyebrow="Personal" title={user.name}
        description={<span className="font-mono text-[12.5px]">Level {ov.level} · {ov.title} · {ov.xp} XP · 🔥 {ov.streak.current} day streak{user.role === 'ADMIN' ? ' · admin' : ''}</span>} />
      <Panel className="p-5">
        <ProfileForm email={user.email} initial={{
          name: user.name, program: p?.program ?? '', yearLevel: p?.yearLevel ?? null, bio: p?.bio ?? '',
          humorMode: p?.humorMode ?? 'friendly', language: p?.language ?? 'auto',
        }} />
      </Panel>
      <Panel className="mt-6 p-5"><PasswordForm /></Panel>
    </>
  );
}
