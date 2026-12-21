import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { firstOrLastPosition } from '@/services/library';

// Only redirects, so there is nothing to stream: the route may block.
export const instant = false;

/** /books/<slug> opens where the student left off. */
export default async function BookPage({ params }: PageProps<'/books/[slug]'>) {
  const { slug } = await params;
  const user = await requireUser();
  const p = await firstOrLastPosition(user.id, slug);
  if (p == null) notFound();
  redirect(`/books/${slug}/${p}`);
}
