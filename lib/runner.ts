'use client';

export type RunnerEvent =
  | { type: 'log'; level: 'log' | 'info' | 'warn' | 'error'; text: string }
  | { type: 'test'; name: string; passed: boolean; message?: string; file?: string }
  | { type: 'error'; text: string };

export type RunRequest =
  | { mode: 'run'; files: Record<string, string>; entry: string }
  | { mode: 'test'; files: Record<string, string> }
  | { mode: 'challenge'; code: string; functionName: string; tests: { name: string; args: unknown[]; expected: unknown }[] };

export type RunResult = { ok: boolean; ms: number; timedOut: boolean };

/**
 * Runs code in a fresh sandboxed worker (public/runner.worker.js). A run that takes longer than
 * `timeoutMs` (an infinite loop, usually) is stopped by terminating the worker.
 */
export function runInSandbox(req: RunRequest, onEvent: (e: RunnerEvent) => void, timeoutMs = 5000): { result: Promise<RunResult>; stop: () => void } {
  const worker = new Worker('/runner.worker.js');
  const id = Math.random().toString(36).slice(2);
  let settle: (r: RunResult) => void = () => {};
  const started = performance.now();
  const result = new Promise<RunResult>((resolve) => { settle = resolve; });
  const finish = (r: RunResult) => { clearTimeout(timer); worker.terminate(); settle(r); };
  const timer = setTimeout(() => {
    onEvent({ type: 'error', text: `Stopped after ${timeoutMs / 1000}s. Is there an infinite loop? 🌀` });
    finish({ ok: false, ms: timeoutMs, timedOut: true });
  }, timeoutMs);
  worker.onmessage = (ev: MessageEvent<{ id: string; type: string } & Record<string, unknown>>) => {
    const d = ev.data;
    if (d.id !== id) return;
    if (d.type === 'done') finish({ ok: Boolean(d.ok), ms: Number(d.ms), timedOut: false });
    else onEvent(d as unknown as RunnerEvent);
  };
  worker.onerror = (ev) => {
    ev.preventDefault();
    onEvent({ type: 'error', text: ev.message || 'The runner crashed.' });
    finish({ ok: false, ms: Math.round(performance.now() - started), timedOut: false });
  };
  worker.postMessage({ id, ...req });
  return { result, stop: () => { onEvent({ type: 'error', text: 'Stopped.' }); finish({ ok: false, ms: Math.round(performance.now() - started), timedOut: false }); } };
}
