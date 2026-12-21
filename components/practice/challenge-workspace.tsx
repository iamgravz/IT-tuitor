'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { motion } from 'motion/react';
import { Bot, Check, CircleDashed, Lightbulb, Loader2, Play, RotateCcw, Square, X } from 'lucide-react';
import { toast } from 'sonner';
import { submitChallengeAction } from '@/app/(app)/practice/actions';
import { celebrate } from '@/components/common/reward';
import { ACTION_PROMPTS, CodeEditor, type CodeAction, type Marker } from '@/components/ide/code-editor';
import { Markdown } from '@/components/nexa/markdown';
import { NexaChat } from '@/components/nexa/nexa-chat';
import { NexaContext, useWorkspace } from '@/components/shell/workspace';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { runInSandbox, type RunnerEvent } from '@/lib/runner';
import type { ChallengeDetail } from '@/services/practice';
import { cn } from '@/lib/utils';

type TestState = { name: string; passed: boolean; message?: string };
type Line = { kind: 'log' | 'warn' | 'error' | 'info'; text: string };
type MobileTab = 'problem' | 'code' | 'tests' | 'nexa';

function show(v: unknown): string {
  try { return JSON.stringify(v); } catch { return String(v); }
}

export function ChallengeWorkspace({ c }: { c: ChallengeDetail }) {
  const { askNexa } = useWorkspace();
  const draftKey = `nexa:challenge:${c.slug}`;
  const [code, setCode] = useState(c.lastCode ?? c.starterCode);
  const [results, setResults] = useState<TestState[] | null>(null);
  const [logs, setLogs] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const [solved, setSolved] = useState(c.solved);
  const [hintsShown, setHintsShown] = useState(0);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [selection, setSelection] = useState('');
  const [tab, setTab] = useState<MobileTab>('code');
  const [nexaLine, setNexaLine] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const stopRef = useRef<(() => void) | null>(null);

  // A draft in this browser wins over the last submission.
  useEffect(() => {
    const draft = localStorage.getItem(draftKey);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage after hydration
    if (draft && draft !== code) setCode(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);
  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(draftKey, code), 400);
    return () => clearTimeout(t);
  }, [code, draftKey]);

  const passed = results?.filter((r) => r.passed).length ?? 0;
  const failed = results ? results.length - passed : 0;

  function run() {
    if (running) return;
    setRunning(true);
    setResults([]);
    setLogs([]);
    setNexaLine(null);
    setTab((t) => (t === 'problem' || t === 'code' ? 'tests' : t));
    const got: TestState[] = [];
    const out: Line[] = [];
    const onEvent = (e: RunnerEvent) => {
      if (e.type === 'test') { got.push({ name: e.name, passed: e.passed, message: e.message }); setResults([...got]); }
      else if (e.type === 'log') { out.push({ kind: e.level === 'log' ? 'log' : e.level, text: e.text }); setLogs([...out]); }
      else { out.push({ kind: 'error', text: e.text }); setLogs([...out]); }
    };
    const { result, stop } = runInSandbox({ mode: 'challenge', code, functionName: c.functionName, tests: c.tests }, onEvent);
    stopRef.current = stop;
    void result.then((r) => {
      stopRef.current = null;
      setRunning(false);
      // Tests that never reported (a crash before they ran) count as failed.
      const count = got.filter((t) => t.passed).length;
      if (!got.length) setResults(c.tests.map((t) => ({ name: t.name, passed: false, message: r.timedOut ? 'timed out' : 'did not run' })));
      startSubmit(async () => {
        const s = await submitChallengeAction(c.slug, code, count);
        if (!s.ok) { toast.error(s.error); return; }
        setNexaLine(s.nexa);
        if (s.solved) {
          setSolved(true);
          celebrate(s.award, c.title);
          if (!s.award.awarded) toast.success(`✓ All ${c.tests.length} tests passed.`);
        }
      });
    });
  }

  function onAction(a: CodeAction, sel: string) {
    if (a === 'ask') { askNexa(''); setTab('nexa'); return; }
    askNexa(`${ACTION_PROMPTS[a]}\n\n\`\`\`javascript\n${sel || code}\n\`\`\``);
    setTab('nexa');
  }

  const failing = results?.filter((r) => !r.passed) ?? [];
  const errorsText = [
    ...markers.filter((m) => m.severity === 'error').map((m) => `line ${m.line}: ${m.message}`),
    ...failing.map((f) => `${f.name}: ${f.message ?? 'failed'}`),
  ].join('\n');

  const problem = (
    <div className="space-y-5 p-4 sm:p-5">
      <div>
        <div className="mb-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span>{c.subject}</span><span aria-hidden="true">·</span>
          <span className={cn(c.difficulty === 'beginner' ? 'text-success' : c.difficulty === 'intermediate' ? 'text-warning' : 'text-destructive')}>{c.difficulty}</span>
          <span aria-hidden="true">·</span><span>{c.xp} XP</span>
          {solved ? <span className="flex items-center gap-1 text-success"><Check className="size-3" aria-hidden="true" />solved</span> : null}
        </div>
        <h1 className="text-lg font-semibold tracking-tight">{c.title}</h1>
      </div>
      <Markdown>{c.prompt}</Markdown>
      <div>
        <h2 className="eyebrow mb-2">tests</h2>
        <ul className="space-y-1 font-mono text-[12px]">
          {c.tests.map((t) => {
            const r = results?.find((x) => x.name === t.name);
            return (
              <li key={t.name} className="flex items-start gap-2">
                <TestIcon state={r ? (r.passed ? 'pass' : 'fail') : running ? 'running' : 'idle'} />
                <span className="min-w-0 break-words">{c.functionName}({t.args.map(show).join(', ')}) <span className="text-muted-foreground">→ {show(t.expected)}</span></span>
              </li>
            );
          })}
        </ul>
      </div>
      {c.hints.length ? (
        <div>
          <h2 className="eyebrow mb-2">hints</h2>
          <div className="space-y-2">
            {c.hints.slice(0, hintsShown).map((h, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2 rounded-md border border-border bg-card px-3 py-2 text-[13px]">
                <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" /><Markdown className="min-w-0 [&_p]:my-0">{h}</Markdown>
              </motion.div>
            ))}
            {hintsShown < c.hints.length ? (
              <Button variant="ghost" size="sm" onClick={() => setHintsShown((n) => n + 1)}><Lightbulb /> Show hint {hintsShown + 1} of {c.hints.length}</Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );

  const testsPanel = (
    <div className="space-y-3 p-4 font-mono text-[12.5px]">
      {results == null ? (
        <p className="text-muted-foreground">Run the tests to see results. <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd></p>
      ) : (
        <>
          <div className={cn('flex items-center gap-2', results.length && !failed && !running ? 'text-success' : failed ? 'text-destructive' : 'text-muted-foreground')} role="status" aria-live="polite">
            {running ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
            {running ? 'running…' : `${passed}/${c.tests.length} passed`}
            {submitting ? <span className="text-muted-foreground">· saving</span> : null}
          </div>
          <ul className="space-y-1.5">
            {results.map((r) => (
              <li key={r.name} className="flex items-start gap-2">
                <TestIcon state={r.passed ? 'pass' : 'fail'} />
                <span className="min-w-0"><span>{r.name}</span>{r.message ? <span className="block break-words text-destructive/90">{r.message}</span> : null}</span>
              </li>
            ))}
          </ul>
          {logs.length ? (
            <div className="border-t border-border pt-2">
              <div className="eyebrow mb-1">console</div>
              {logs.map((l, i) => <pre key={i} className={cn('whitespace-pre-wrap break-words', l.kind === 'error' ? 'text-destructive' : l.kind === 'warn' ? 'text-warning' : 'text-muted-foreground')}>{l.text}</pre>)}
            </div>
          ) : null}
          {nexaLine ? (
            <div className="flex gap-2 border-t border-border pt-2 font-sans text-[13px] text-muted-foreground">
              <Bot className="mt-0.5 size-3.5 shrink-0 text-nexa" aria-hidden="true" />
              <div className="space-y-2">
                <p>{nexaLine}</p>
                {failed ? (
                  <Button variant="outline" size="sm" onClick={() => { askNexa(`My solution for "${c.title}" fails ${failed} test${failed === 1 ? '' : 's'}. Give me a hint, not the answer.`); setTab('nexa'); }}>
                    <Bot /> Hint from NEXA
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );

  const editor = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
        <span className="font-mono text-[12px]">solution.js</span>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => { setCode(c.starterCode); setResults(null); setLogs([]); }} title="Reset to the starter code"><RotateCcw /> <span className="hidden sm:inline">Reset</span></Button>
        {running
          ? <Button size="sm" variant="secondary" onClick={() => stopRef.current?.()}><Square /> Stop</Button>
          : <Button size="sm" onClick={run}><Play /> Run tests</Button>}
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor path={`challenge/${c.slug}/solution.js`} value={code} onChange={setCode} onRun={run} onMarkers={setMarkers} onSelection={setSelection} onAction={onAction} />
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <NexaContext value={{
        kind: 'challenge', title: c.title, subtitle: solved ? 'Solved' : `${c.tests.length} tests`, ref: { challengeSlug: c.slug },
        restriction: solved ? 'none' : 'hints-only',
        code: { fileName: 'solution.js', language: 'javascript', content: code, selection: selection || undefined, errors: errorsText || undefined, output: logs.map((l) => l.text).join('\n') || undefined },
      }} />

      {/* Mobile tabs */}
      <div role="tablist" aria-label="Challenge views" className="flex shrink-0 border-b border-border lg:hidden">
        {(['problem', 'code', 'tests', 'nexa'] as const).map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cn('flex-1 py-2.5 text-[13px] capitalize', tab === t ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground')}>
            {t === 'tests' && results ? `tests ${passed}/${c.tests.length}` : t === 'nexa' ? 'NEXA' : t}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className={cn('min-h-0 w-full overflow-y-auto scroll-thin lg:block lg:w-[26rem] lg:shrink-0 lg:border-r lg:border-border', tab === 'problem' ? 'block' : 'hidden')}>
          {problem}
        </aside>
        <section className={cn('min-w-0 flex-1 flex-col lg:flex', tab === 'code' || tab === 'tests' ? 'flex' : 'hidden')} aria-label="Code">
          <div className={cn('min-h-0 flex-1 flex-col lg:flex', tab === 'code' ? 'flex' : 'hidden')}>{editor}</div>
          <div className={cn('shrink-0 overflow-y-auto border-t border-border scroll-thin lg:block lg:h-56', tab === 'tests' ? 'block flex-1' : 'hidden')}>
            {testsPanel}
          </div>
        </section>
        <div className={cn('min-h-0 flex-1 flex-col lg:hidden', tab === 'nexa' ? 'flex' : 'hidden')}>
          <NexaChat variant="panel" />
        </div>
      </div>
    </div>
  );
}

function TestIcon({ state }: { state: 'pass' | 'fail' | 'running' | 'idle' }) {
  if (state === 'pass') return <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-label="passed" />;
  if (state === 'fail') return <X className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-label="failed" />;
  if (state === 'running') return <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />;
  return <CircleDashed className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />;
}
