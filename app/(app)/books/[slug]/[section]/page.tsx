import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Reader } from '@/components/library/reader';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { readerData } from '@/services/library';

export default function SectionPage({ params }: PageProps<'/books/[slug]/[section]'>) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[44rem] space-y-3 px-4 py-8"><Skeleton className="h-4 w-40" /><Skeleton className="h-8 w-80" /><Skeleton className="mt-6 h-96" /></div>}>
      <Section params={params} />
    </Suspense>
  );
}

async function Section({ params }: { params: PageProps<'/books/[slug]/[section]'>['params'] }) {
  const { slug, section } = await params;
  const position = Number(section);
  if (!Number.isInteger(position) || position < 0) notFound();
  const user = await requireUser();
  const data = await readerData(user.id, slug, position);
  if (!data) notFound();
  return <Reader key={data.section.id} data={data} />;
}
