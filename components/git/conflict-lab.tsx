'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, GitMerge, RotateCcw, TriangleAlert } from 'lucide-react';
import { SimButton } from '@/components/sims/git-flow';
import { cn } from '@/lib/utils';

const OURS = `function greet(name) {
  return "Hello, " + name + "!";
}`;
const THEIRS = `function greet(name) {
  return \`Kumusta, \${name}!\`;
}`;
const CONFLICTED = `// src/greet.js
<<<<<<< HEAD
${OURS}
=======
${THEIRS}
>>>>>>> feature/tagalog
`;

const MARKERS = /^(<{7}|={7}|>{7})/m;

type Stage = 'conflict' | 'added' | 'committed';

/**
 * A merge conflict to resolve by hand: pick a side (or edit), remove the markers, then add and commit.
 * Mirrors what `git merge` leaves in a file.
 */
export function ConflictLab({ onResolved }: { onResolved?: () => void }) {
  const [text, setText] = useState(CONFLICTED);
  const [stage, setStage] = useState<Stage>('conflict');
  const [log, setLog] = useState<string[]>([
    '$ git merge feature/tagalog',
    'Auto-merging src/greet.js',
    'CONFLICT (content): Merge conflict in src/greet.js',
    'Automatic merge failed; fix conflicts and then commit the result.',
  ]);
  const hasMarkers = MARKERS.test(text);
  const say = (...l: string[]) => setLog((x) => [...x, ...l].slice(-8));

  const take = (which: 'ours' | 'theirs' | 'both') => {
    const body = which === 'ours' ? OURS : which === 'theirs' ? THEIRS : `${OURS}\n\nfunction greetTl(name) {\n  return \`Kumusta, \${name}!\`;\n}`;
    setText(`// src/greet.js\n${body}\n`);
  };

  const add = () => {
    if (hasMarkers) { say('$ git add src/greet.js', 'error: src/greet.js still has conflict markers (<<<<<<< ======= >>>>>>>).'); return; }
    if (!/function\s+greet\s*\(/.test(text)) { say('$ git add src/greet.js', 'hint: greet() is gone. Other files call it; keep it.'); return; }
    setStage('added');
    say('$ git add src/greet.js', '$ git status', 'All conflicts fixed but you are still merging.', '  (use "git commit" to conclude merge)');
  };

  const commit = () => {
    if (stage !== 'added') return;
    setStage('committed');
    say('$ git commit -m "Merge feature/tagalog"', "[main 9c4e1aa] Merge feature/tagalog");
    onResolved?.();
  };

  const reset = () => {
    setText(CONFLICTED);
    setStage('conflict');
    setLog(['$ git merge feature/tagalog', 'CONFLICT (content): Merge conflict in src/greet.js']);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <span className={cn('flex items-center gap-1 rounded px-1.5 py-0.5 font-mono',
          stage === 'committed' ? 'bg-success/15 text-success' : hasMarkers ? 'bg-destructive/15 text-destructive' : 'bg-warning/15 text-warning')}>
          {stage === 'committed' ? <Check className="size-3" /> : hasMarkers ? <TriangleAlert className="size-3" /> : <GitMerge className="size-3" />}
          {stage === 'committed' ? 'merged' : hasMarkers ? 'both modified: src/greet.js' : stage === 'added' ? 'resolved, staged' : 'resolved, not staged'}
        </span>
        <span className="text-muted-foreground">Keep one side, both, or edit the file yourself.</span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="overflow-hidden rounded-md border border-border bg-code">
          <div className="flex h-8 items-center justify-between border-b border-border px-3 font-mono text-[11px] text-muted-foreground">
            <span>src/greet.js</span>
            <span className="flex gap-1">
              <SimButton variant="ghost" onClick={() => take('ours')} disabled={stage !== 'conflict'}>current</SimButton>
              <SimButton variant="ghost" onClick={() => take('theirs')} disabled={stage !== 'conflict'}>incoming</SimButton>
              <SimButton variant="ghost" onClick={() => take('both')} disabled={stage !== 'conflict'}>both</SimButton>
            </span>
          </div>
          <label className="sr-only" htmlFor="conflict-file">Contents of src/greet.js</label>
          <textarea
            id="conflict-file" value={text} onChange={(e) => setText(e.target.value)} readOnly={stage !== 'conflict'} spellCheck={false}
            rows={12}
            className="block w-full resize-y bg-transparent p-3 font-mono text-[12.5px] leading-5 outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>
        <div className="flex min-h-40 flex-col rounded-md border border-border bg-code">
          <div className="flex h-8 items-center border-b border-border px-3 font-mono text-[11px] text-muted-foreground">terminal</div>
          <div className="flex-1 space-y-0.5 overflow-y-auto p-3 font-mono text-[11.5px] scroll-thin" aria-live="polite">
            <AnimatePresence initial={false}>
              {log.map((l, i) => (
                <motion.div key={`${i}-${l}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className={cn('whitespace-pre-wrap break-words', l.startsWith('$') ? 'text-foreground' : /CONFLICT \(|^error|failed;/.test(l) ? 'text-destructive' : 'text-muted-foreground')}>
                  {l}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <SimButton onClick={add} disabled={stage !== 'conflict'}>git add src/greet.js</SimButton>
        <SimButton onClick={commit} disabled={stage !== 'added'}>git commit</SimButton>
        <SimButton variant="ghost" onClick={reset}><RotateCcw className="size-3" /> Reset</SimButton>
      </div>
    </div>
  );
}
