import Link from 'next/link';
import { ArrowRight, Bot, GitBranch, SquareTerminal } from 'lucide-react';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';

const FEATURES = [
  { icon: Bot, title: 'NEXA, your AI tutor', body: 'Sees your lesson, code and errors. Explains first, jokes second, never makes you feel slow.' },
  { icon: SquareTerminal, title: 'A real workspace', body: 'Editor, files, terminal and tests in the browser. Write code, run it, ask about it.' },
  { icon: GitBranch, title: 'Git you can touch', body: 'Stage, commit and push in an interactive repo before you do it on your own projects.' },
];

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between px-5">
        <Brand href="/" />
        <nav className="flex items-center gap-1.5" aria-label="Account">
          <Button asChild variant="ghost" size="sm"><Link href="/login">Log in</Link></Button>
          <Button asChild size="sm"><Link href="/register">Get started</Link></Button>
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5">
        <section className="grid items-center gap-10 py-14 lg:grid-cols-[1fr_1.1fr] lg:py-20">
          <div>
            <p className="eyebrow mb-4">AI tutor for IT students</p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Learn IT inside a developer workspace.</h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
              Lessons, an editor, a Git lab and an AI tutor in one place. Programming, web, SQL, networking, Git and security,
              taught the way you will actually use them.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              <Button asChild><Link href="/register">Create free account <ArrowRight /></Link></Button>
              <Button asChild variant="outline"><Link href="/login">I have an account</Link></Button>
            </div>
          </div>

          {/* A static preview of the workspace: a lesson question answered by NEXA. */}
          <div className="overflow-hidden rounded-lg border border-border bg-card shadow-2xl shadow-black/40" aria-hidden="true">
            <div className="flex h-9 items-center gap-2 border-b border-border px-3 font-mono text-[11px] text-muted-foreground">
              <span className="flex gap-1.5"><span className="size-2.5 rounded-full bg-secondary" /><span className="size-2.5 rounded-full bg-secondary" /><span className="size-2.5 rounded-full bg-secondary" /></span>
              <span className="ml-2">Git &amp; GitHub / Staging</span>
            </div>
            <div className="grid sm:grid-cols-[1fr_15rem]">
              <div className="border-b border-border bg-code p-4 font-mono text-[12px] leading-6 sm:border-b-0 sm:border-r">
                <div><span className="text-muted-foreground">$</span> git status</div>
                <div className="text-muted-foreground">On branch main</div>
                <div className="text-muted-foreground">Changes not staged for commit:</div>
                <div className="pl-4 text-destructive">modified: src/app.js</div>
                <div className="mt-2"><span className="text-muted-foreground">$</span> git add src/app.js</div>
                <div><span className="text-muted-foreground">$</span> git commit -m <span className="text-primary">&quot;Fix login redirect&quot;</span></div>
                <div className="text-muted-foreground">[main 3f2a91c] Fix login redirect</div>
              </div>
              <div className="space-y-3 p-4 text-[12.5px] leading-relaxed">
                <div className="ml-auto w-fit rounded-md bg-secondary px-2.5 py-1.5">Why do I need staging?</div>
                <div>
                  <div className="mb-1 text-[11px] font-medium">NEXA</div>
                  <p className="text-muted-foreground">Staging lets you choose exactly what goes into the next commit.</p>
                  <p className="mt-2 font-mono text-[11px] text-foreground">Working → Staging → Commit → Remote</p>
                  <p className="mt-2 text-muted-foreground">Git is basically asking: “Sure ka bang lahat &apos;yan isasama?” 😄</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3" aria-label="What is inside">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-background p-5">
              <f.icon className="size-4 text-muted-foreground" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-medium">{f.title}</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-5 py-8 text-xs text-muted-foreground">
        NEXA · Built for IT students. Mistakes are just version 0.1 of learning. ·{' '}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy</Link>
      </footer>
    </div>
  );
}
