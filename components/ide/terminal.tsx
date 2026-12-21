'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

export type TermLine = { kind: 'cmd' | 'out' | 'err' | 'info' | 'ok'; text: string };

export type ShellApi = {
  files: () => Record<string, string>;
  /** The project as it was when opened: the first commit. */
  baseline: () => Record<string, string>;
  run: (entry: string, print: (l: TermLine) => void) => Promise<void>;
  test: (print: (l: TermLine) => void) => Promise<void>;
};

/** A tiny in-browser git: HEAD is a snapshot of the files; add/commit move changes along. */
type MiniGit = { head: Record<string, string>; staged: Record<string, string | null>; log: { hash: string; message: string }[] };

function diff(base: Record<string, string>, now: Record<string, string>) {
  const changes: { path: string; status: 'modified' | 'new file' | 'deleted' }[] = [];
  for (const p of Object.keys(now)) {
    if (!(p in base)) changes.push({ path: p, status: 'new file' });
    else if (base[p] !== now[p]) changes.push({ path: p, status: 'modified' });
  }
  for (const p of Object.keys(base)) if (!(p in now)) changes.push({ path: p, status: 'deleted' });
  return changes.sort((a, b) => a.path.localeCompare(b.path));
}

const HELP = [
  'Commands (a sandboxed shell, not a real machine):',
  '  node <file>        run a JavaScript file',
  '  npm test           run every *.test.js file',
  '  ls                 list project files',
  '  cat <file>         print a file',
  '  git status         changes since your last commit',
  '  git add <file|.>   stage changes',
  '  git commit -m "…"  commit staged changes',
  '  git log            show commits',
  '  clear              clear the terminal',
];

export function Terminal({ api, lines, setLines, onExplain }: {
  api: ShellApi;
  lines: TermLine[];
  setLines: (fn: (l: TermLine[]) => TermLine[]) => void;
  onExplain?: (text: string) => void;
}) {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [hIndex, setHIndex] = useState(-1);
  const [busy, setBusy] = useState(false);
  const git = useRef<MiniGit | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines]);

  const print = (l: TermLine) => setLines((all) => [...all, l]);
  const repo = () => {
    git.current ??= { head: { ...api.baseline() }, staged: {}, log: [{ hash: '0000000', message: 'Initial project' }] };
    return git.current;
  };

  async function exec(raw: string) {
    const cmd = raw.trim();
    if (!cmd) return;
    print({ kind: 'cmd', text: cmd });
    setHistory((h) => [cmd, ...h.slice(0, 49)]);
    setHIndex(-1);
    const [name, ...args] = cmd.match(/"[^"]*"|\S+/g) ?? [];
    const files = api.files();
    switch (name) {
      case 'help': HELP.forEach((t) => print({ kind: 'info', text: t })); return;
      case 'clear': setLines(() => []); return;
      case 'ls': Object.keys(files).sort().forEach((f) => print({ kind: 'out', text: f })); return;
      case 'cat': {
        const f = args[0];
        if (!f || !(f in files)) { print({ kind: 'err', text: `cat: ${f ?? ''}: No such file` }); return; }
        files[f].split('\n').forEach((t) => print({ kind: 'out', text: t }));
        return;
      }
      case 'node': {
        const f = args[0];
        if (!f) { print({ kind: 'err', text: 'Usage: node <file>' }); return; }
        const path = f in files ? f : `${f}.js` in files ? `${f}.js` : null;
        if (!path) { print({ kind: 'err', text: `Error: Cannot find module '${f}'` }); return; }
        setBusy(true); await api.run(path, print); setBusy(false);
        return;
      }
      case 'npm':
        if (args[0] === 'test' || (args[0] === 'run' && args[1] === 'test')) { setBusy(true); await api.test(print); setBusy(false); return; }
        if (args[0] === 'start') { setBusy(true); await api.run('src/main.js', print); setBusy(false); return; }
        print({ kind: 'err', text: 'Only `npm test` and `npm start` work in the sandbox (no package installs).' });
        return;
      case 'git': {
        const g = repo();
        const sub = args[0];
        // The index is HEAD with the staged changes applied.
        const index: Record<string, string> = { ...g.head };
        for (const [p, v] of Object.entries(g.staged)) { if (v === null) delete index[p]; else index[p] = v; }
        if (sub === 'status') {
          const staged = diff(g.head, index);
          const unstaged = diff(index, files);
          print({ kind: 'out', text: 'On branch main' });
          if (!staged.length && !unstaged.length) { print({ kind: 'out', text: 'nothing to commit, working tree clean' }); return; }
          if (staged.length) {
            print({ kind: 'out', text: 'Changes to be committed:' });
            staged.forEach((c) => print({ kind: 'ok', text: `  ${c.status}:   ${c.path}` }));
          }
          if (unstaged.length) {
            print({ kind: 'out', text: 'Changes not staged for commit:' });
            unstaged.forEach((c) => print({ kind: 'err', text: `  ${c.status}:   ${c.path}` }));
          }
          return;
        }
        if (sub === 'add') {
          const target = args[1];
          if (!target) { print({ kind: 'err', text: 'Nothing specified, nothing added. Try `git add .`' }); return; }
          const changes = diff(index, files).filter((c) => target === '.' || c.path === target);
          if (!changes.length) { print({ kind: 'info', text: target === '.' ? 'No changes to stage.' : `No changes in ${target}.` }); return; }
          changes.forEach((c) => { g.staged[c.path] = c.status === 'deleted' ? null : files[c.path]; });
          return;
        }
        if (sub === 'commit') {
          const m = args.indexOf('-m');
          const message = m >= 0 ? (args[m + 1] ?? '').replace(/^"|"$/g, '') : '';
          if (!message) { print({ kind: 'err', text: 'Add a message: git commit -m "what you changed"' }); return; }
          const paths = Object.keys(g.staged);
          if (!paths.length) { print({ kind: 'err', text: 'nothing added to commit (use "git add")' }); return; }
          paths.forEach((p) => { if (g.staged[p] === null) delete g.head[p]; else g.head[p] = g.staged[p]!; });
          g.staged = {};
          const hash = Math.random().toString(16).slice(2, 9);
          g.log.unshift({ hash, message });
          print({ kind: 'out', text: `[main ${hash}] ${message}` });
          print({ kind: 'out', text: ` ${paths.length} file${paths.length > 1 ? 's' : ''} changed` });
          return;
        }
        if (sub === 'log') { g.log.forEach((c) => print({ kind: 'out', text: `${c.hash} ${c.message}` })); return; }
        if (sub === 'push') { print({ kind: 'info', text: 'No remote in the sandbox. Try the Git lab to see push in action.' }); return; }
        print({ kind: 'err', text: `git: '${sub ?? ''}' is not supported here. Try: status, add, commit, log` });
        return;
      }
      default:
        print({ kind: 'err', text: `${name}: command not found. Type \`help\`.` });
    }
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !busy) { const c = input; setInput(''); void exec(c); }
    if (e.key === 'ArrowUp') { e.preventDefault(); const i = Math.min(history.length - 1, hIndex + 1); if (history[i]) { setHIndex(i); setInput(history[i]); } }
    if (e.key === 'ArrowDown') { e.preventDefault(); const i = hIndex - 1; setHIndex(Math.max(-1, i)); setInput(i >= 0 ? history[i] : ''); }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLines(() => []); }
  }

  const lastOutput = lines.slice(-30).map((l) => (l.kind === 'cmd' ? `$ ${l.text}` : l.text)).join('\n');

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-code font-mono text-[12.5px] leading-5">
      <div className="scroll-thin min-h-0 flex-1 overflow-auto px-3 py-2" onClick={() => document.getElementById('term-input')?.focus()} role="log" aria-label="Terminal output">
        {lines.length === 0 ? <div className="text-muted-foreground">Type <span className="text-foreground">help</span> for commands. Try <span className="text-foreground">git status</span>.</div> : null}
        {lines.map((l, i) => (
          <div key={i} className={cn('whitespace-pre-wrap break-words', l.kind === 'err' && 'text-destructive', l.kind === 'info' && 'text-muted-foreground', l.kind === 'ok' && 'text-success')}>
            {l.kind === 'cmd' ? <><span className="text-muted-foreground">$ </span>{l.text}</> : l.text || ' '}
          </div>
        ))}
        <div className="flex items-center">
          <span className="text-muted-foreground">$&nbsp;</span>
          <label htmlFor="term-input" className="sr-only">Terminal command</label>
          <input id="term-input" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} disabled={busy}
            autoComplete="off" spellCheck={false} autoCapitalize="off"
            className="min-w-0 flex-1 bg-transparent outline-none" />
        </div>
        <div ref={endRef} />
      </div>
      {onExplain && lines.length ? (
        <button type="button" onClick={() => onExplain(lastOutput)}
          className="absolute right-2 top-2 rounded border border-border bg-card px-2 py-0.5 font-sans text-[11px] text-muted-foreground hover:text-foreground">
          Explain output
        </button>
      ) : null}
    </div>
  );
}
