import Link from 'next/link';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Brand className="mb-8" />
        <div className="rounded-lg border border-border bg-code p-4 font-mono text-[12.5px] leading-6">
          <div><span className="text-primary">$</span> git checkout this-page</div>
          <div className="text-destructive">error: pathspec &apos;this-page&apos; did not match any file(s) known to git</div>
        </div>
        <h1 className="mt-6 text-lg font-semibold">404: page not found</h1>
        <p className="mt-1 text-sm text-muted-foreground">Either it moved, or it never got pushed. Check the URL, or search with Ctrl K once you&apos;re back in.</p>
        <div className="mt-5 flex gap-2">
          <Button asChild><Link href="/dashboard">Go to dashboard</Link></Button>
          <Button variant="outline" asChild><Link href="/subjects">Browse subjects</Link></Button>
        </div>
      </div>
    </main>
  );
}
