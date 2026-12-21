'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { SimButton } from './git-flow';

const STUDENTS = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Ben' }, { id: 3, name: 'Carlo' }, { id: 4, name: 'Dana' }];
const ENROLLMENTS = [{ student_id: 1, subject: 'Database' }, { student_id: 1, subject: 'Networking' }, { student_id: 3, subject: 'Web Dev' }, { student_id: 5, subject: 'Security' }];

type Join = 'INNER' | 'LEFT' | 'RIGHT' | 'FULL';
type Row = { name: string | null; subject: string | null; s?: number; e?: number };

function compute(join: Join): Row[] {
  const rows: Row[] = [];
  const matchedE = new Set<number>();
  STUDENTS.forEach((s, si) => {
    const matches = ENROLLMENTS.map((e, ei) => ({ e, ei })).filter(({ e }) => e.student_id === s.id);
    matches.forEach(({ e, ei }) => { matchedE.add(ei); rows.push({ name: s.name, subject: e.subject, s: si, e: ei }); });
    if (!matches.length && (join === 'LEFT' || join === 'FULL')) rows.push({ name: s.name, subject: null, s: si });
  });
  if (join === 'RIGHT' || join === 'FULL') {
    ENROLLMENTS.forEach((e, ei) => { if (!matchedE.has(ei)) rows.push({ name: null, subject: e.subject, e: ei }); });
  }
  if (join === 'RIGHT') return rows.filter((r) => r.e !== undefined);
  return rows;
}

const NULL = <span className="italic text-muted-foreground">NULL</span>;

/** Two small tables and a JOIN picker. Rows that appear in the result light up. */
export function SqlJoinSim() {
  const [join, setJoin] = useState<Join>('LEFT');
  const result = compute(join);
  const usedS = new Set(result.map((r) => r.s).filter((x) => x !== undefined));
  const usedE = new Set(result.map((r) => r.e).filter((x) => x !== undefined));

  const cell = 'border-b border-border px-2.5 py-1.5 text-left';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="JOIN type">
        {(['INNER', 'LEFT', 'RIGHT', 'FULL'] as Join[]).map((j) => <SimButton key={j} onClick={() => setJoin(j)} pressed={join === j}>{j} JOIN</SimButton>)}
      </div>
      <pre className="overflow-x-auto rounded-md border border-border bg-code px-3 py-2 font-mono text-[12px]">
        <span className="text-[oklch(0.78_0.09_300)]">SELECT</span> s.name, e.subject{'\n'}<span className="text-[oklch(0.78_0.09_300)]">FROM</span> students s{'\n'}<span className="text-primary">{join} JOIN</span> enrollments e <span className="text-[oklch(0.78_0.09_300)]">ON</span> e.student_id = s.id;
      </pre>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <table className="w-full overflow-hidden rounded-md border border-border font-mono text-[12px]">
          <caption className="pb-1 text-left text-[11px] text-muted-foreground">students</caption>
          <thead><tr><th className={cell}>id</th><th className={cell}>name</th></tr></thead>
          <tbody>{STUDENTS.map((s, i) => (
            <tr key={s.id} className={cn('transition-colors', usedS.has(i) ? 'bg-primary/10' : 'opacity-40')}><td className={cell}>{s.id}</td><td className={cell}>{s.name}</td></tr>
          ))}</tbody>
        </table>
        <table className="w-full overflow-hidden rounded-md border border-border font-mono text-[12px]">
          <caption className="pb-1 text-left text-[11px] text-muted-foreground">enrollments</caption>
          <thead><tr><th className={cell}>student_id</th><th className={cell}>subject</th></tr></thead>
          <tbody>{ENROLLMENTS.map((e, i) => (
            <tr key={i} className={cn('transition-colors', usedE.has(i) ? 'bg-info/10' : 'opacity-40')}><td className={cell}>{e.student_id}</td><td className={cell}>{e.subject}</td></tr>
          ))}</tbody>
        </table>
        <table className="w-full overflow-hidden rounded-md border border-primary/40 font-mono text-[12px]" aria-live="polite">
          <caption className="pb-1 text-left text-[11px] text-muted-foreground">result · {result.length} rows</caption>
          <thead><tr><th className={cell}>name</th><th className={cell}>subject</th></tr></thead>
          <tbody>{result.map((r, i) => (
            <tr key={`${join}-${i}`} className="motion-safe:animate-in motion-safe:fade-in-0"><td className={cell}>{r.name ?? NULL}</td><td className={cell}>{r.subject ?? NULL}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        {join === 'INNER' && 'Only Ana and Carlo have enrollments, and student 5 does not exist, so only matched rows remain.'}
        {join === 'LEFT' && 'Every student appears. Ben and Dana have no enrollment, so their subject is NULL.'}
        {join === 'RIGHT' && 'Every enrollment appears. Student 5 has no student row, so the name is NULL.'}
        {join === 'FULL' && 'Everything from both sides: unmatched students and unmatched enrollments both show up with NULLs.'}
      </p>
    </div>
  );
}
