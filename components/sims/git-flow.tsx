'use client';

import { useState } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import { Cloud, FileCode2, GitCommitHorizontal, HardDrive, Layers, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

type Stage = 'working' | 'staged' | 'clean';
type File = { name: string; stage: Stage; version: number };
type Commit = { hash: string; message: string; files: string[] };

const START: File[] = [
  { name: 'src/app.js', stage: 'working', version: 1 },
  { name: 'README.md', stage: 'working', version: 1 },
  { name: 'src/login.js', stage: 'working', version: 1 },
];

const MESSAGES = ['Add login form', 'Update README', 'Fix redirect after login', 'Refactor app setup'];
const hash = () => Math.random().toString(16).slice(2, 9);

function Col({ title, icon: Icon, children, hint }: { title: string; icon: typeof Layers; children: React.ReactNode; hint: string }) {
  return (
    <div className="flex min-h-36 flex-col rounded-md border border-border bg-background/60">
      <div className="flex items-center gap-1.5 border-b border-border px-2.5 py-1.5 text-[12px] font-medium"><Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />{title}</div>
      <div className="flex flex-1 flex-col gap-1.5 p-2">{children}</div>
      <div className="px-2.5 pb-2 text-[11px] text-muted-foreground">{hint}</div>
    </div>
  );
}

function Chip({ f, onAdd }: { f: File; onAdd: (name: string) => void }) {
  return (
    <motion.div layout layoutId={`file-${f.name}`} transition={{ type: 'spring', stiffness: 500, damping: 38 }}
      className={cn('flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[11.5px]', f.stage === 'staged' ? 'border-success/40 text-success' : 'border-destructive/40 text-destructive')}>
      <FileCode2 className="size-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate" title={f.name}>{f.name.split('/').pop()}</span>
      {f.stage === 'working' ? (
        <button type="button" onClick={() => onAdd(f.name)} aria-label={`git add ${f.name}`} title={`git add ${f.name}`}
          className="shrink-0 rounded bg-secondary px-1.5 text-[11px] leading-5 text-foreground hover:bg-accent">+</button>
      ) : null}
    </motion.div>
  );
}

function CommitDot({ c, i }: { c: Commit; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
      className="flex items-center gap-1.5 font-mono text-[11px]">
      <GitCommitHorizontal className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span className="text-muted-foreground">{c.hash}</span>
      <span className="truncate">{c.message}</span>
    </motion.div>
  );
}

/**
 * Working tree → staging → local repository → remote.
 * Click `git add` on a file, then commit, then push, and watch each stage change.
 * `onPushed` fires after the first successful push (the Git page uses it for XP).
 */
export function GitFlowSim({ onPushed, compact }: { onPushed?: () => void; compact?: boolean }) {
  const [files, setFiles] = useState<File[]>(START);
  const [local, setLocal] = useState<Commit[]>([]);
  const [remote, setRemote] = useState<Commit[]>([]);
  const [log, setLog] = useState<string[]>(['$ git status', 'Changes not staged for commit: 3 files']);
  const [pushed, setPushed] = useState(false);

  const say = (...lines: string[]) => setLog((l) => [...l, ...lines].slice(-8));
  const working = files.filter((f) => f.stage === 'working');
  const staged = files.filter((f) => f.stage === 'staged');
  const ahead = local.length - remote.length;

  function add(name?: string) {
    const targets = name ? [name] : working.map((f) => f.name);
    if (!targets.length) { say('$ git add .', 'Nothing to add: working tree clean.'); return; }
    setFiles((fs) => fs.map((f) => (targets.includes(f.name) ? { ...f, stage: 'staged' } : f)));
    say(`$ git add ${name ?? '.'}`);
  }
  function commit() {
    if (!staged.length) { say('$ git commit', 'nothing to commit (use "git add" first)'); return; }
    const c = { hash: hash(), message: MESSAGES[local.length % MESSAGES.length], files: staged.map((f) => f.name) };
    setLocal((l) => [...l, c]);
    setFiles((fs) => fs.map((f) => (f.stage === 'staged' ? { ...f, stage: 'clean' } : f)));
    say(`$ git commit -m "${c.message}"`, `[main ${c.hash}] ${c.files.length} file${c.files.length > 1 ? 's' : ''} changed`);
  }
  function push() {
    if (ahead <= 0) { say('$ git push', 'Everything up-to-date'); return; }
    setRemote(local);
    say('$ git push origin main', `To github.com:student/project.git  ${remote.at(-1)?.hash ?? '0000000'}..${local.at(-1)?.hash} main -> main`);
    if (!pushed) { setPushed(true); onPushed?.(); }
  }
  function edit() {
    const clean = files.filter((f) => f.stage === 'clean');
    const f = clean[Math.floor(Math.random() * clean.length)];
    if (!f) { say('(all files already have changes)'); return; }
    setFiles((fs) => fs.map((x) => (x.name === f.name ? { ...x, stage: 'working', version: x.version + 1 } : x)));
    say(`(you edited ${f.name})`);
  }
  function reset() { setFiles(START); setLocal([]); setRemote([]); setLog(['$ git status', 'Changes not staged for commit: 3 files']); }

  return (
    <div className="space-y-3">
      <LayoutGroup>
        <div className={cn('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4')}>
          <Col title="Working tree" icon={FileCode2} hint="Edited, not staged">
            {working.map((f) => <Chip key={f.name} f={f} onAdd={add} />)}
            {!working.length ? <p className="text-[11px] text-muted-foreground">Clean ✓</p> : null}
          </Col>
          <Col title="Staging area" icon={Layers} hint="Goes into the next commit">
            {staged.map((f) => <Chip key={f.name} f={f} onAdd={add} />)}
            {!staged.length ? <p className="text-[11px] text-muted-foreground">Empty</p> : null}
          </Col>
          <Col title="Local repository" icon={HardDrive} hint={ahead > 0 ? `${ahead} commit${ahead > 1 ? 's' : ''} ahead of origin` : 'Up to date with origin'}>
            {local.slice(-4).map((c, i) => <CommitDot key={c.hash} c={c} i={i} />)}
            {!local.length ? <p className="text-[11px] text-muted-foreground">No commits yet</p> : null}
          </Col>
          <Col title="Remote · origin" icon={Cloud} hint="GitHub">
            {remote.slice(-4).map((c, i) => <CommitDot key={c.hash} c={c} i={i} />)}
            {!remote.length ? <p className="text-[11px] text-muted-foreground">Nothing pushed</p> : null}
          </Col>
        </div>
      </LayoutGroup>

      <div className="flex flex-wrap gap-1.5">
        <SimButton onClick={() => add()}>git add .</SimButton>
        <SimButton onClick={commit} disabled={!staged.length}>git commit</SimButton>
        <SimButton onClick={push} disabled={ahead <= 0}>git push</SimButton>
        <SimButton onClick={edit} variant="ghost">Edit a file</SimButton>
        <SimButton onClick={reset} variant="ghost"><RotateCcw className="size-3" /> Reset</SimButton>
      </div>

      <div className="rounded-md border border-border bg-code px-3 py-2 font-mono text-[11.5px] leading-5" role="log" aria-label="Git output" aria-live="polite">
        {log.map((l, i) => <div key={i} className={l.startsWith('$') ? 'text-foreground' : 'text-muted-foreground'}>{l}</div>)}
      </div>
    </div>
  );
}

export function SimButton({ children, onClick, disabled, variant = 'solid', pressed }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; variant?: 'solid' | 'ghost'; pressed?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={pressed}
      className={cn('flex h-7 items-center gap-1 rounded-md px-2.5 font-mono text-[12px] disabled:opacity-40',
        variant === 'solid' ? 'border border-border bg-secondary hover:bg-accent' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        pressed && 'border-primary/50 bg-primary/10 text-foreground')}>
      {children}
    </button>
  );
}
