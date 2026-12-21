'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** A runtime error, shown like a terminal trace. The real message stays in the server log (digest). */
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const digest = error instanceof Error && 'digest' in error ? String((error as Error & { digest?: string }).digest ?? '') : '';
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-xl flex-col justify-center px-4 py-12">
      <div className="rounded-lg border border-border bg-code p-4 font-mono text-[12.5px] leading-6">
        <div><span className="text-primary">$</span> npm run this-page</div>
        <div className="text-destructive">Uncaught RuntimeError: something broke on our side</div>
        <div className="text-muted-foreground">    at YourPage (it&apos;s not you, it&apos;s us)</div>
        {digest ? <div className="text-muted-foreground">    digest: {digest}</div> : null}
      </div>
      <h1 className="mt-6 text-lg font-semibold">That one&apos;s a bug. Ours, not yours.</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your progress is saved. Try again; if it keeps happening, send an admin the digest above.</p>
      <div className="mt-5 flex gap-2">
        <Button onClick={() => retry()}><RotateCcw /> Try again</Button>
        <Button variant="outline" asChild><Link href="/dashboard">Go home</Link></Button>
      </div>
    </div>
  );
}
