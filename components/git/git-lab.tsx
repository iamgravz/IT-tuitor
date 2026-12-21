'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { Check, SquareTerminal } from 'lucide-react';
import { completeGitStep } from '@/app/(app)/git/actions';
import { celebrate } from '@/components/common/reward';
import { NexaContext } from '@/components/shell/workspace';
import { GitBranchSim } from '@/components/sims/git-branch';
import { GitFlowSim } from '@/components/sims/git-flow';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ConflictLab } from './conflict-lab';

type Step = 'flow' | 'branch' | 'conflict';

const STEPS: Array<{ id: Step; title: string; body: string }> = [
  { id: 'flow', title: 'Add, commit, push', body: 'Stage the changed files, commit them, then push to the remote. Watch each file move between areas.' },
  { id: 'branch', title: 'Branch and merge', body: 'Create feature/login, commit on it, switch back to main and merge it in.' },
  { id: 'conflict', title: 'Resolve a merge conflict', body: 'Two branches changed the same lines. Pick what to keep, remove the markers, add and commit.' },
];

const CHEATSHEET: Array<[string, string]> = [
  ['git status', 'what changed, what is staged'],
  ['git add <file>', 'stage a change'],
  ['git commit -m "msg"', 'save staged changes'],
  ['git push', 'upload commits'],
  ['git pull', 'fetch + merge from remote'],
  ['git switch -c <name>', 'new branch, switch to it'],
  ['git merge <branch>', 'bring commits in'],
  ['git log --oneline', 'short history'],
];

export function GitLab({ done: initial }: { done: Step[] }) {
  const [done, setDone] = useState<Set<Step>>(() => new Set(initial));

  const complete = useCallback((step: Step) => {
    setDone((d) => new Set(d).add(step));
    void completeGitStep(step).then((r) => celebrate(r, `Git lab · ${STEPS.find((s) => s.id === step)?.title}`)).catch(() => {});
  }, []);
  const onPushed = useCallback(() => complete('flow'), [complete]);
  const onMerged = useCallback(() => complete('branch'), [complete]);
  const onResolved = useCallback(() => complete('conflict'), [complete]);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_16rem]">
      <NexaContext value={{ kind: 'git', title: 'Git workspace', subtitle: `${done.size}/${STEPS.length} exercises done` }} />
      <div className="min-w-0 space-y-6">
        {STEPS.map((s, i) => (
          <section key={s.id} aria-labelledby={`git-${s.id}`} className="rounded-lg border border-border bg-card">
            <header className="flex items-start gap-3 border-b border-border px-4 py-3">
              <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[10.5px]',
                done.has(s.id) ? 'bg-success/15 text-success' : 'bg-secondary text-muted-foreground')}>
                {done.has(s.id) ? <Check className="size-3" aria-label="Done" /> : i + 1}
              </span>
              <div className="min-w-0">
                <h2 id={`git-${s.id}`} className="text-sm font-medium">{s.title}</h2>
                <p className="text-[13px] text-muted-foreground">{s.body}</p>
              </div>
              <span className="ml-auto shrink-0 font-mono text-[11px] text-muted-foreground">{done.has(s.id) ? 'XP +25 ✓' : '+25 XP'}</span>
            </header>
            <div className="p-4">
              {s.id === 'flow' ? <GitFlowSim onPushed={onPushed} /> : s.id === 'branch' ? <GitBranchSim onMerged={onMerged} /> : <ConflictLab onResolved={onResolved} />}
            </div>
          </section>
        ))}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="eyebrow mb-3">progress</h2>
          <div className="font-mono text-[12.5px]">
            <span className="text-primary">{'█'.repeat(done.size * 3)}</span><span className="text-secondary">{'█'.repeat((STEPS.length - done.size) * 3)}</span>
            <span className="ml-2 text-muted-foreground">{done.size}/{STEPS.length}</span>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="eyebrow mb-3">cheatsheet</h2>
          <dl className="space-y-2">
            {CHEATSHEET.map(([cmd, what]) => (
              <div key={cmd}>
                <dt className="font-mono text-[12px] text-foreground">{cmd}</dt>
                <dd className="text-[12px] text-muted-foreground">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
        <Button asChild variant="outline" className="w-full"><Link href="/ide"><SquareTerminal /> Real commands in the IDE terminal</Link></Button>
      </aside>
    </div>
  );
}
