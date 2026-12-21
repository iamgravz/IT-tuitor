'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { SimButton } from './git-flow';

type Commit = { id: string; branch: string; parents: string[]; message: string };
type State = { commits: Commit[]; heads: Record<string, string>; current: string; log: string[] };

const ROW = 44;
const COL = 64;
const START: State = {
  commits: [{ id: 'a1f3c2e', branch: 'main', parents: [], message: 'Initial commit' }, { id: 'b72d9e0', branch: 'main', parents: ['a1f3c2e'], message: 'Add navbar' }],
  heads: { main: 'b72d9e0' },
  current: 'main',
  log: ['$ git log --oneline', 'b72d9e0 Add navbar', 'a1f3c2e Initial commit'],
};
const id = () => Math.random().toString(16).slice(2, 9);
const MESSAGES: Record<string, string[]> = {
  main: ['Update footer', 'Fix typo', 'Bump version'],
  'feature/login': ['Add login form', 'Validate password', 'Style login page'],
};

/** Create a branch, commit on it, switch back, merge. The graph shows where HEAD is. */
/** Whether commit `a` is reachable from commit `b`. */
function isAncestor(st: State, a: string, b: string): boolean {
  const seen = new Set<string>();
  const walk = (cid: string): boolean => {
    if (cid === a) return true;
    if (seen.has(cid)) return false;
    seen.add(cid);
    return (st.commits.find((c) => c.id === cid)?.parents ?? []).some(walk);
  };
  return walk(b);
}

export function GitBranchSim({ onMerged }: { onMerged?: () => void } = {}) {
  const [s, setS] = useState<State>(START);
  const merged = useRef(false);
  const mergedIntoMain = s.current === 'main' && Boolean(s.heads['feature/login']) && s.commits.some((c) => c.branch === 'feature/login')
    && isAncestor(s, s.heads['feature/login'], s.heads.main);
  useEffect(() => {
    if (mergedIntoMain && !merged.current) { merged.current = true; onMerged?.(); }
  }, [mergedIntoMain, onMerged]);
  const branches = Object.keys(s.heads);
  const lanes = useMemo(() => Object.fromEntries(branches.map((b, i) => [b, i])), [branches]);
  const say = (st: State, ...l: string[]) => ({ ...st, log: [...st.log, ...l].slice(-7) });

  function commit() {
    setS((st) => {
      const pool = MESSAGES[st.current] ?? ['Work in progress'];
      const n = st.commits.filter((c) => c.branch === st.current).length;
      const c: Commit = { id: id(), branch: st.current, parents: [st.heads[st.current]], message: pool[n % pool.length] };
      return say({ ...st, commits: [...st.commits, c], heads: { ...st.heads, [st.current]: c.id } }, `$ git commit -m "${c.message}"`, `[${st.current} ${c.id}] ${c.message}`);
    });
  }
  function createBranch() {
    setS((st) => (st.heads['feature/login']
      ? say(st, '$ git switch -c feature/login', "fatal: a branch named 'feature/login' already exists")
      : say({ ...st, heads: { ...st.heads, 'feature/login': st.heads[st.current] }, current: 'feature/login' }, '$ git switch -c feature/login', "Switched to a new branch 'feature/login'")));
  }
  function switchTo(b: string) {
    setS((st) => say({ ...st, current: b }, `$ git switch ${b}`, `Switched to branch '${b}'`));
  }
  function merge() {
    setS((st) => {
      const other = st.current === 'main' ? 'feature/login' : 'main';
      if (!st.heads[other]) return say(st, `$ git merge ${other}`, `merge: ${other} - not something we can merge`);
      if (st.heads[other] === st.heads[st.current]) return say(st, `$ git merge ${other}`, 'Already up to date.');
      // Fast-forward when the current branch has nothing the other lacks.
      const ancestors = new Set<string>();
      const walk = (cid: string) => { if (ancestors.has(cid)) return; ancestors.add(cid); st.commits.find((c) => c.id === cid)?.parents.forEach(walk); };
      walk(st.heads[other]);
      if (ancestors.has(st.heads[st.current])) {
        return say({ ...st, heads: { ...st.heads, [st.current]: st.heads[other] } }, `$ git merge ${other}`, 'Fast-forward');
      }
      const c: Commit = { id: id(), branch: st.current, parents: [st.heads[st.current], st.heads[other]], message: `Merge branch '${other}'` };
      return say({ ...st, commits: [...st.commits, c], heads: { ...st.heads, [st.current]: c.id } }, `$ git merge ${other}`, "Merge made by the 'ort' strategy.");
    });
  }

  const pos = (c: Commit, i: number) => ({ x: 24 + i * COL, y: 22 + (lanes[c.branch] ?? 0) * ROW });
  const index = new Map(s.commits.map((c, i) => [c.id, i]));
  const width = Math.max(320, 48 + s.commits.length * COL);
  const height = 44 + (branches.length - 1) * ROW;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-md border border-border bg-background/60">
        <svg width={width} height={height + 8} role="img" aria-label={`Commit graph. HEAD is on ${s.current}.`} className="block">
          {s.commits.flatMap((c, i) => c.parents.map((p) => {
            const pi = index.get(p)!;
            const a = pos(s.commits[pi], pi); const b = pos(c, i);
            return <path key={`${p}-${c.id}`} d={`M${a.x},${a.y} C${(a.x + b.x) / 2},${a.y} ${(a.x + b.x) / 2},${b.y} ${b.x},${b.y}`} stroke="currentColor" className="text-border" strokeWidth={2} fill="none" />;
          }))}
          {s.commits.map((c, i) => {
            const p = pos(c, i);
            const isHead = s.heads[s.current] === c.id;
            return (
              <motion.g key={c.id} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: `${p.x}px ${p.y}px` }}>
                <circle cx={p.x} cy={p.y} r={7} className={isHead ? 'fill-primary' : 'fill-secondary'} stroke="currentColor" strokeWidth={1.5} />
                <title>{`${c.id} ${c.message}`}</title>
              </motion.g>
            );
          })}
          {/* One label per commit, so branches pointing at the same commit don't overlap. */}
          {[...new Set(branches.map((b) => s.heads[b]))].map((cid) => {
            const ci = index.get(cid)!;
            const p = pos(s.commits[ci], ci);
            const here = branches.filter((b) => s.heads[b] === cid).sort((a, b) => (a === s.current ? -1 : b === s.current ? 1 : 0));
            const head = here[0] === s.current;
            return (
              <text key={cid} x={p.x + 12} y={p.y - 10} fontSize={11} fontFamily="var(--font-geist-mono)">
                {here.map((b, i) => (
                  <tspan key={b} className={b === s.current ? 'fill-foreground' : 'fill-muted-foreground'}>
                    {i ? ', ' : ''}{head && i === 0 ? `HEAD → ${b}` : b}
                  </tspan>
                ))}
              </text>
            );
          })}
        </svg>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <SimButton onClick={createBranch}>git switch -c feature/login</SimButton>
        <SimButton onClick={commit}>git commit</SimButton>
        {branches.map((b) => <SimButton key={b} onClick={() => switchTo(b)} pressed={b === s.current}>git switch {b}</SimButton>)}
        <SimButton onClick={merge}>git merge {s.current === 'main' ? 'feature/login' : 'main'}</SimButton>
        <SimButton onClick={() => setS(START)} variant="ghost"><RotateCcw className="size-3" /> Reset</SimButton>
      </div>
      <div className="rounded-md border border-border bg-code px-3 py-2 font-mono text-[11.5px] leading-5" role="log" aria-live="polite" aria-label="Git output">
        {s.log.map((l, i) => <div key={i} className={l.startsWith('$') ? 'text-foreground' : 'text-muted-foreground'}>{l}</div>)}
      </div>
    </div>
  );
}
