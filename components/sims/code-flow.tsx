'use client';

import { useState } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SimButton } from './git-flow';

const CODE = [
  'const score = SCORE;',
  'if (score >= 75) {',
  "  console.log('Passed');",
  '} else {',
  "  console.log('Try again');",
  '}',
];

type Step = { line: number; note: string; vars: Record<string, string>; out?: string };

function steps(score: number): Step[] {
  const pass = score >= 75;
  return [
    { line: 0, note: `A variable named score now holds ${score}.`, vars: { score: String(score) } },
    { line: 1, note: `Is ${score} >= 75? ${pass ? 'Yes → true' : 'No → false'}.`, vars: { score: String(score), 'score >= 75': String(pass) } },
    pass
      ? { line: 2, note: 'The condition was true, so the if-block runs.', vars: { score: String(score) }, out: 'Passed' }
      : { line: 4, note: 'The condition was false, so the else-block runs.', vars: { score: String(score) }, out: 'Try again' },
    { line: 5, note: 'Done. Only one of the two blocks ever runs.', vars: { score: String(score) } },
  ];
}

/** Step through a tiny program: which line runs, the variables, and the output. */
export function CodeFlowSim() {
  const [score, setScore] = useState(82);
  const [i, setI] = useState(-1);
  const all = steps(score);
  const step = i >= 0 ? all[i] : null;
  const output = all.slice(0, i + 1).map((s) => s.out).filter(Boolean);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-mono text-[12px]">
          score =
          <input type="number" min={0} max={100} value={score} onChange={(e) => { setScore(Math.max(0, Math.min(100, Number(e.target.value) || 0))); setI(-1); }}
            className="h-7 w-16 rounded border border-input bg-background px-2 outline-none focus:border-ring" />
        </label>
        <SimButton onClick={() => setI((x) => Math.min(all.length - 1, x + 1))} disabled={i >= all.length - 1}><ChevronRight className="size-3" /> Step</SimButton>
        <SimButton onClick={() => setI(-1)} variant="ghost"><RotateCcw className="size-3" /> Restart</SimButton>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ol className="overflow-x-auto rounded-md border border-border bg-code py-2 font-mono text-[12.5px]">
          {CODE.map((l, n) => (
            <li key={n} className={cn('flex gap-3 px-3 py-0.5 transition-colors', step?.line === n && 'bg-primary/15')} aria-current={step?.line === n ? 'step' : undefined}>
              <span className="w-4 shrink-0 text-right text-muted-foreground">{n + 1}</span>
              <span className="whitespace-pre">{l.replace('SCORE', String(score))}</span>
            </li>
          ))}
        </ol>
        <div className="space-y-2 text-[12.5px]">
          <div className="rounded-md border border-border p-2.5">
            <div className="eyebrow mb-1">Variables</div>
            {step ? Object.entries(step.vars).map(([k, v]) => <div key={k} className="font-mono"><span className="text-muted-foreground">{k}</span> = {v}</div>) : <p className="text-muted-foreground">Press Step to start.</p>}
          </div>
          <div className="rounded-md border border-border bg-code p-2.5 font-mono">
            <div className="eyebrow mb-1 font-sans">Console</div>
            {output.length ? output.map((o, n) => <div key={n}>{o}</div>) : <span className="text-muted-foreground">(empty)</span>}
          </div>
          <p className="text-muted-foreground" aria-live="polite">{step?.note}</p>
        </div>
      </div>
    </div>
  );
}
