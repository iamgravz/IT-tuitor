'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Bot, ChevronDown, ChevronRight, CircleAlert, FilePlus2, FileCode2, FileJson, FileText, Folder, FolderOpen, Loader2,
  PanelLeftClose, PanelLeftOpen, Pencil, Play, RotateCcw, Square, Trash2, TriangleAlert, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { NexaChat } from '@/components/nexa/nexa-chat';
import { useWorkspace } from '@/components/shell/workspace';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { runInSandbox, type RunnerEvent } from '@/lib/runner';
import { cn } from '@/lib/utils';
import { ACTION_PROMPTS as PROMPTS, CodeEditor, languageFor, type CodeAction, type Marker } from './code-editor';
import { Terminal, type TermLine } from './terminal';

type FileMap = Record<string, string>;
type PanelTab = 'terminal' | 'output' | 'problems' | 'tests';
type MobileTab = 'code' | 'files' | 'output' | 'nexa';
type TestResult = { name: string; passed: boolean; message?: string; file?: string };


/* ---------- File tree ---------- */

type TreeNode = { name: string; path: string; children?: TreeNode[] };

function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', children: [] };
  for (const p of paths) {
    const parts = p.split('/');
    let node = root;
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join('/');
      const isFile = i === parts.length - 1;
      node.children ??= [];
      let next = node.children.find((c) => c.name === part && Boolean(c.children) === !isFile);
      if (!next) { next = { name: part, path, ...(isFile ? {} : { children: [] }) }; node.children.push(next); }
      node = next;
    });
  }
  const sort = (n: TreeNode[]): TreeNode[] => n
    .sort((a, b) => (a.children && !b.children ? -1 : !a.children && b.children ? 1 : a.name.localeCompare(b.name)))
    .map((c) => (c.children ? { ...c, children: sort(c.children) } : c));
  return sort(root.children ?? []);
}

function FileIcon({ path, className }: { path: string; className?: string }) {
  const ext = path.split('.').pop();
  const Icon = ext === 'json' ? FileJson : ext === 'md' ? FileText : FileCode2;
  return <Icon className={cn('size-3.5 shrink-0 text-muted-foreground', className)} aria-hidden="true" />;
}

function FileTree({ files, active, dirty, onOpen, onNew, onRename, onDelete }: {
  files: string[]; active: string; dirty: Set<string>;
  onOpen: (p: string) => void; onNew: () => void; onRename: (p: string) => void; onDelete: (p: string) => void;
}) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const tree = useMemo(() => buildTree(files), [files]);
  const toggle = (p: string) => setClosed((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n; });

  const render = (nodes: TreeNode[], depth: number) => nodes.map((n) => (
    <li key={n.path}>
      {n.children ? (
        <>
          <button type="button" onClick={() => toggle(n.path)} aria-expanded={!closed.has(n.path)}
            className="flex h-6 w-full items-center gap-1 rounded px-1 text-left text-[12.5px] text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            style={{ paddingLeft: 4 + depth * 12 }}>
            {closed.has(n.path) ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
            {closed.has(n.path) ? <Folder className="size-3.5" /> : <FolderOpen className="size-3.5" />}
            <span className="truncate">{n.name}</span>
          </button>
          {!closed.has(n.path) ? <ul>{render(n.children, depth + 1)}</ul> : null}
        </>
      ) : (
        <div className={cn('group flex h-6 items-center rounded', n.path === active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground')}>
          <button type="button" onClick={() => onOpen(n.path)} aria-current={n.path === active ? 'true' : undefined}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[12.5px]" style={{ paddingLeft: 20 + depth * 12 }}>
            <FileIcon path={n.path} />
            <span className="truncate">{n.name}</span>
            {dirty.has(n.path) ? <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground" aria-label="unsaved" /> : null}
          </button>
          <span className="hidden shrink-0 items-center pr-1 group-focus-within:flex group-hover:flex">
            <button type="button" onClick={() => onRename(n.path)} aria-label={`Rename ${n.path}`} className="rounded p-0.5 hover:bg-background"><Pencil className="size-3" /></button>
            <button type="button" onClick={() => onDelete(n.path)} aria-label={`Delete ${n.path}`} className="rounded p-0.5 hover:bg-background hover:text-destructive"><Trash2 className="size-3" /></button>
          </span>
        </div>
      )}
    </li>
  ));

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center justify-between px-3">
        <span className="eyebrow">Explorer</span>
        <button type="button" onClick={onNew} aria-label="New file" title="New file" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"><FilePlus2 className="size-3.5" /></button>
      </div>
      <div className="px-3 pb-1 font-mono text-[11px] text-muted-foreground">student-project</div>
      <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto px-1.5 pb-3" aria-label="Project files">{render(tree, 0)}</ul>
    </div>
  );
}

/* ---------- Workspace ---------- */

export function IdeWorkspace() {
  const { setNexa, askNexa } = useWorkspace();
  const [files, setFiles] = useState<FileMap | null>(null);
  const [saved, setSaved] = useState<FileMap>({});
  const [open, setOpen] = useState<string[]>([]);
  const [active, setActive] = useState('');
  const [selection, setSelection] = useState('');
  const [markers, setMarkers] = useState<Record<string, Marker[]>>({});
  const [tab, setTab] = useState<PanelTab>('output');
  const [mobileTab, setMobileTab] = useState<MobileTab>('code');
  const [output, setOutput] = useState<TermLine[]>([]);
  const [term, setTerm] = useState<TermLine[]>([]);
  const [tests, setTests] = useState<TestResult[] | null>(null);
  const [running, setRunning] = useState<null | 'run' | 'test'>(null);
  const [explorer, setExplorer] = useState(true);
  const [panelH, setPanelH] = useState(220);
  const [dialog, setDialog] = useState<null | { kind: 'new' | 'rename' | 'delete' | 'reset'; path?: string }>(null);
  const [nameInput, setNameInput] = useState('');
  const stopRef = useRef<(() => void) | null>(null);
  const filesRef = useRef<FileMap>({});
  const baselineRef = useRef<FileMap>({});
  useEffect(() => { filesRef.current = files ?? {}; }, [files]);

  // Load the project (the server creates the starter files on first visit).
  useEffect(() => {
    let cancelled = false;
    fetch('/api/ide/files').then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { files: { name: string; content: string }[] }) => {
        if (cancelled) return;
        const map = Object.fromEntries(d.files.map((f) => [f.name, f.content]));
        setFiles(map); setSaved(map); baselineRef.current = map;
        const first = 'src/main.js' in map ? 'src/main.js' : Object.keys(map)[0] ?? '';
        setOpen(first ? [first] : []); setActive(first);
      })
      .catch(() => { if (!cancelled) { setFiles({}); toast.error('Could not load your project. Retry by refreshing.'); } });
    try { const h = Number(localStorage.getItem('nexa:ide-panel')); if (h >= 120 && h <= 600) setPanelH(h); } catch { /* default */ }
    return () => { cancelled = true; };
  }, []);

  const dirty = useMemo(() => new Set(Object.keys(files ?? {}).filter((p) => files?.[p] !== saved[p])), [files, saved]);

  const save = useCallback(async (path: string, content: string, quiet = true) => {
    const r = await fetch('/api/ide/files', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: path, content }) });
    if (r.ok) { setSaved((s) => ({ ...s, [path]: content })); if (!quiet) toast('Saved.'); }
    else { const e = (await r.json().catch(() => null)) as { error?: string } | null; toast.error(e?.error ?? 'Save failed.'); }
  }, []);

  // Autosave the active file 800ms after typing stops.
  useEffect(() => {
    if (!files || !active || !dirty.has(active)) return;
    const content = files[active];
    const t = setTimeout(() => { void save(active, content); }, 800);
    return () => clearTimeout(t);
  }, [files, active, dirty, save]);

  // Tell NEXA what is open: file, selection, errors, last output.
  const errorsText = (markers[active] ?? []).filter((m) => m.severity === 'error').map((m) => `${active}:${m.line}:${m.column} ${m.message}`).join('\n');
  const outputText = output.slice(-40).map((l) => l.text).join('\n');
  const content = files?.[active] ?? '';
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setNexa({
      kind: 'ide', title: active, subtitle: 'student-project',
      code: { fileName: active, language: languageFor(active), content: content.slice(0, 40_000), selection: selection || undefined, output: outputText || undefined, errors: errorsText || undefined },
    }), 300);
    return () => clearTimeout(t);
  }, [active, content, selection, outputText, errorsText, setNexa]);
  useEffect(() => () => setNexa(null), [setNexa]);

  function openFile(p: string) {
    setOpen((o) => (o.includes(p) ? o : [...o, p]));
    setActive(p);
    setMobileTab('code');
  }
  function closeFile(p: string) {
    setOpen((o) => {
      const next = o.filter((x) => x !== p);
      if (p === active) setActive(next[next.length - 1] ?? '');
      return next;
    });
  }

  const collect = (lines: TermLine[], print?: (l: TermLine) => void) => (e: RunnerEvent) => {
    let l: TermLine | null = null;
    if (e.type === 'log') l = { kind: e.level === 'error' ? 'err' : e.level === 'warn' ? 'info' : 'out', text: e.text };
    if (e.type === 'error') l = { kind: 'err', text: e.text };
    if (e.type === 'test') l = { kind: e.passed ? 'ok' : 'err', text: `${e.passed ? '✓' : '✗'} ${e.name}${e.message ? ` — ${e.message}` : ''}` };
    if (l) { lines.push(l); print?.(l); }
  };

  async function run(entry = active, print?: (l: TermLine) => void) {
    if (!entry.endsWith('.js')) { toast('Only JavaScript runs in the browser sandbox. Python is a planned integration.'); return; }
    setRunning('run');
    if (!print) { setTab('output'); setMobileTab((t) => (t === 'code' || t === 'files' ? 'output' : t)); }
    const lines: TermLine[] = [{ kind: 'cmd', text: `node ${entry}` }];
    setOutput([...lines]);
    const handler = collect(lines, (l) => { print?.(l); setOutput([...lines]); });
    const { result, stop } = runInSandbox({ mode: 'run', files: filesRef.current, entry }, handler);
    stopRef.current = stop;
    const r = await result;
    const done: TermLine = { kind: r.ok ? 'info' : 'err', text: r.ok ? `Done in ${r.ms}ms` : r.timedOut ? 'Timed out' : 'Exited with an error' };
    lines.push(done); print?.(done); setOutput([...lines]);
    stopRef.current = null; setRunning(null);
  }

  async function runTests(print?: (l: TermLine) => void) {
    setRunning('test');
    if (!print) { setTab('tests'); setMobileTab('output'); }
    const results: TestResult[] = [];
    const lines: TermLine[] = [];
    const { result, stop } = runInSandbox({ mode: 'test', files: filesRef.current }, (e) => {
      if (e.type === 'test') { results.push(e); setTests([...results]); }
      collect(lines, print)(e);
    });
    setTests([]);
    stopRef.current = stop;
    const r = await result;
    const passed = results.filter((t) => t.passed).length;
    print?.({ kind: r.ok ? 'ok' : 'err', text: `Tests: ${passed} passed, ${results.length - passed} failed` });
    if (r.ok && results.length) toast.success(`✓ All ${results.length} tests passed. 🚀`);
    stopRef.current = null; setRunning(null);
  }

  function onAction(a: CodeAction, sel: string) {
    const code = sel || content;
    if (a === 'ask') { askNexa(''); return; }
    askNexa(`${PROMPTS[a]}\n\n\`\`\`${languageFor(active)}\n${code}\n\`\`\``);
    setMobileTab('nexa');
  }

  async function confirmDialog() {
    if (!dialog || !files) return;
    const name = nameInput.trim().replace(/^\/+/, '');
    if (dialog.kind === 'new') {
      if (!name) return;
      if (name in files) { toast.error(`${name} already exists.`); return; }
      const r = await fetch('/api/ide/files', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, content: '' }) });
      if (!r.ok) { toast.error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Could not create the file.'); return; }
      setFiles({ ...files, [name]: '' }); setSaved((s) => ({ ...s, [name]: '' })); openFile(name);
    } else if (dialog.kind === 'rename' && dialog.path) {
      if (!name || name === dialog.path) { setDialog(null); return; }
      const r = await fetch('/api/ide/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from: dialog.path, to: name }) });
      if (!r.ok) { toast.error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Rename failed.'); return; }
      const { [dialog.path]: body, ...rest } = files;
      setFiles({ ...rest, [name]: body }); setSaved((s) => { const { [dialog.path!]: b, ...r2 } = s; return { ...r2, [name]: b }; });
      setOpen((o) => o.map((x) => (x === dialog.path ? name : x)));
      if (active === dialog.path) setActive(name);
    } else if (dialog.kind === 'delete' && dialog.path) {
      const r = await fetch(`/api/ide/files?name=${encodeURIComponent(dialog.path)}`, { method: 'DELETE' });
      if (!r.ok) { toast.error('Delete failed.'); return; }
      const { [dialog.path]: _gone, ...rest } = files;
      void _gone;
      setFiles(rest); closeFile(dialog.path);
    } else if (dialog.kind === 'reset') {
      const r = await fetch('/api/ide/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset' }) });
      if (!r.ok) { toast.error('Reset failed.'); return; }
      const d = (await r.json()) as { files: { name: string; content: string }[] };
      const map = Object.fromEntries(d.files.map((f) => [f.name, f.content]));
      setFiles(map); setSaved(map); baselineRef.current = map; setOpen(['src/main.js']); setActive('src/main.js');
    }
    setDialog(null);
  }

  function startResize(e: ReactPointerEvent) {
    const startY = e.clientY;
    const startH = panelH;
    const move = (ev: PointerEvent) => setPanelH(Math.min(600, Math.max(120, startH - (ev.clientY - startY))));
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      setPanelH((h) => { try { localStorage.setItem('nexa:ide-panel', String(h)); } catch { /* not saved */ } return h; });
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }

  if (!files) {
    return <div className="flex h-full items-center justify-center gap-2 font-mono text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Opening student-project…</div>;
  }

  const allMarkers = Object.entries(markers).flatMap(([f, ms]) => ms.map((m) => ({ ...m, file: f })));
  const errorCount = allMarkers.filter((m) => m.severity === 'error').length;
  const passed = tests?.filter((t) => t.passed).length ?? 0;

  const tree = (
    <FileTree files={Object.keys(files)} active={active} dirty={dirty} onOpen={openFile}
      onNew={() => { setNameInput('src/'); setDialog({ kind: 'new' }); }}
      onRename={(p) => { setNameInput(p); setDialog({ kind: 'rename', path: p }); }}
      onDelete={(p) => setDialog({ kind: 'delete', path: p })} />
  );

  const toolbar = (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border bg-sidebar px-1.5">
      <button type="button" onClick={() => setExplorer((v) => !v)} aria-label={explorer ? 'Hide explorer' : 'Show explorer'} title="Explorer"
        className="hidden size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground md:flex">
        {explorer ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
      </button>
      {/* Editor tabs */}
      <div className="scroll-thin flex min-w-0 flex-1 items-stretch overflow-x-auto" role="toolbar" aria-label="Open files">
        {open.map((p) => (
          <div key={p} className={cn('group flex shrink-0 items-center border-r border-border', p === active ? 'bg-code text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            <button type="button" aria-pressed={p === active} onClick={() => setActive(p)} className="flex h-9 items-center gap-1.5 pl-3 pr-1 font-mono text-[12px]">
              <FileIcon path={p} /> {p.split('/').pop()}
              {dirty.has(p) ? <span className="size-1.5 rounded-full bg-muted-foreground" aria-label="unsaved" /> : null}
            </button>
            <button type="button" onClick={() => closeFile(p)} aria-label={`Close ${p}`} className="mr-1 rounded p-0.5 opacity-60 hover:bg-accent hover:opacity-100"><X className="size-3" /></button>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1 pl-1">
        <button type="button" onClick={() => setDialog({ kind: 'reset' })} title="Reset project" aria-label="Reset project to the starter files"
          className="hidden size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground sm:flex"><RotateCcw className="size-3.5" /></button>
        {running ? (
          <button type="button" onClick={() => stopRef.current?.()} className="flex h-7 items-center gap-1.5 rounded-md bg-secondary px-2.5 text-[12.5px]">
            <Square className="size-3 fill-current" /> Stop
          </button>
        ) : (
          <button type="button" onClick={() => void run()} disabled={!active.endsWith('.js')} title="Run (Ctrl+Enter)"
            className="flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-[12.5px] font-medium text-primary-foreground disabled:opacity-40">
            <Play className="size-3 fill-current" /> Run
          </button>
        )}
      </div>
    </div>
  );

  const editor = active ? (
    <CodeEditor
      path={active}
      value={files[active] ?? ''}
      onChange={(v) => setFiles((f) => ({ ...(f ?? {}), [active]: v }))}
      onRun={() => void run()}
      onSave={() => void save(active, filesRef.current[active] ?? '', false)}
      onMarkers={(m) => setMarkers((all) => ({ ...all, [active]: m }))}
      onSelection={setSelection}
      onAction={onAction}
    />
  ) : (
    <div className="flex h-full flex-col items-center justify-center gap-2 bg-code text-center">
      <p className="text-sm">No file open.</p>
      <p className="text-xs text-muted-foreground">Pick one from the explorer, or create a new file.</p>
    </div>
  );

  const panelTabs: { id: PanelTab; label: string; badge?: string }[] = [
    { id: 'terminal', label: 'Terminal' },
    { id: 'output', label: 'Output' },
    { id: 'problems', label: 'Problems', badge: errorCount ? String(errorCount) : undefined },
    { id: 'tests', label: 'Tests', badge: tests?.length ? `${passed}/${tests.length}` : undefined },
  ];

  const panelBody = (
    <div className="min-h-0 flex-1">
      {tab === 'terminal' ? (
        <Terminal
          lines={term}
          setLines={setTerm}
          api={{ files: () => filesRef.current, baseline: () => baselineRef.current, run: (e, print) => run(e, print), test: (print) => runTests(print) }}
          onExplain={(text) => { askNexa(`Explain this terminal output:\n\n\`\`\`\n${text}\n\`\`\``); setMobileTab('nexa'); }}
        />
      ) : tab === 'output' ? (
        <div className="scroll-thin relative h-full overflow-auto bg-code px-3 py-2 font-mono text-[12.5px] leading-5" role="log" aria-label="Program output">
          {output.length === 0 ? <p className="text-muted-foreground">Press Run (Ctrl+Enter) to see output here.</p> : output.map((l, i) => (
            <div key={i} className={cn('whitespace-pre-wrap break-words', l.kind === 'err' && 'text-destructive', l.kind === 'info' && 'text-muted-foreground', l.kind === 'cmd' && 'text-muted-foreground')}>
              {l.kind === 'cmd' ? `$ ${l.text}` : l.text || ' '}
            </div>
          ))}
          {output.some((l) => l.kind === 'err') ? (
            <button type="button" onClick={() => { askNexa(`My program failed. Why, and how do I fix it?\n\n\`\`\`\n${outputText}\n\`\`\``); setMobileTab('nexa'); }}
              className="absolute right-2 top-2 flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 font-sans text-[11px] text-muted-foreground hover:text-foreground">
              <Bot className="size-3" /> Ask NEXA about this error
            </button>
          ) : null}
        </div>
      ) : tab === 'problems' ? (
        <div className="scroll-thin h-full overflow-auto bg-code py-1 text-[12.5px]">
          {allMarkers.length === 0 ? <p className="px-3 py-1 text-muted-foreground">No problems detected. ✓</p> : (
            <ul>
              {allMarkers.map((m, i) => (
                <li key={i}>
                  <button type="button" onClick={() => openFile(m.file)} className="flex w-full items-start gap-2 px-3 py-1 text-left hover:bg-accent/50">
                    {m.severity === 'error' ? <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-destructive" /> : <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />}
                    <span className="min-w-0 flex-1">{m.message}</span>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{m.file}:{m.line}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="scroll-thin h-full overflow-auto bg-code px-3 py-2 text-[12.5px]">
          <div className="mb-2 flex items-center gap-3">
            <button type="button" onClick={() => void runTests()} disabled={Boolean(running)}
              className="flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 hover:bg-accent disabled:opacity-50">
              <Play className="size-3" /> Run tests
            </button>
            {tests?.length ? <span className={cn('font-mono text-xs', passed === tests.length ? 'text-success' : 'text-destructive')}>{passed}/{tests.length} passed</span> : null}
          </div>
          {tests === null ? <p className="text-muted-foreground">Runs every file ending in <code className="font-mono">.test.js</code>.</p> : (
            <ul className="space-y-1 font-mono text-[12px]">
              {tests.map((t, i) => (
                <li key={i} className={t.passed ? 'text-success' : 'text-destructive'}>
                  {t.passed ? '✓' : '✗'} <span className="text-foreground">{t.name}</span>
                  {t.message ? <div className="pl-4 text-muted-foreground">{t.message}</div> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Phones: one area at a time. */}
      <div className="flex h-10 shrink-0 border-b border-border md:hidden" role="tablist" aria-label="IDE views">
        {(['code', 'files', 'output', 'nexa'] as MobileTab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={mobileTab === t} onClick={() => setMobileTab(t)}
            className={cn('flex-1 text-[13px] capitalize', mobileTab === t ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground')}>
            {t === 'nexa' ? 'NEXA' : t}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        {explorer ? <aside className="hidden w-56 shrink-0 border-r border-border bg-sidebar md:block" aria-label="Explorer">{tree}</aside> : null}

        <div className={cn('min-w-0 flex-1 flex-col', mobileTab === 'code' || mobileTab === 'output' ? 'flex' : 'hidden md:flex')}>
          <div className={cn('min-h-0 flex-1 flex-col', mobileTab === 'code' ? 'flex' : 'hidden md:flex')}>
            {toolbar}
            <div className="min-h-0 flex-1">{editor}</div>
          </div>
          {/* Bottom panel: Terminal / Output / Problems / Tests */}
          <div
            className={cn('min-h-0 flex-col border-t border-border md:h-[var(--ide-panel-h)] md:flex-none', mobileTab === 'output' ? 'flex flex-1' : 'hidden md:flex')}
            style={{ '--ide-panel-h': `${panelH}px` } as CSSProperties}
          >
            <div
              role="separator" aria-orientation="horizontal" aria-label="Resize panel" tabIndex={0}
              aria-valuenow={panelH} aria-valuemin={120} aria-valuemax={600}
              onPointerDown={startResize}
              onKeyDown={(e) => { if (e.key === 'ArrowUp') setPanelH((h) => Math.min(600, h + 20)); if (e.key === 'ArrowDown') setPanelH((h) => Math.max(120, h - 20)); }}
              className="hidden h-1 cursor-row-resize bg-transparent hover:bg-primary/30 md:block"
            />
            <div className="flex h-8 shrink-0 items-center gap-0.5 bg-sidebar px-1.5" role="tablist" aria-label="Panel">
              {panelTabs.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                  className={cn('flex h-6 items-center gap-1.5 rounded px-2 text-[12px]', tab === t.id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                  {t.label}
                  {t.badge ? <span className="rounded bg-secondary px-1 font-mono text-[10px]">{t.badge}</span> : null}
                </button>
              ))}
              {running ? <span className="ml-auto flex items-center gap-1.5 pr-2 font-mono text-[11px] text-muted-foreground"><Loader2 className="size-3 animate-spin" /> {running === 'run' ? 'running' : 'testing'}</span> : null}
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{panelBody}</div>
          </div>
        </div>

        {mobileTab === 'files' ? <div className="flex-1 bg-sidebar md:hidden">{tree}</div> : null}
        {mobileTab === 'nexa' ? <div className="flex min-h-0 flex-1 flex-col bg-sidebar md:hidden"><NexaChat variant="panel" /></div> : null}
      </div>

      <AlertDialog open={dialog !== null} onOpenChange={(o) => { if (!o) setDialog(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {dialog?.kind === 'new' ? 'New file' : dialog?.kind === 'rename' ? 'Rename file' : dialog?.kind === 'delete' ? `Delete ${dialog.path}?` : 'Reset the project?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dialog?.kind === 'delete' ? 'This removes the file from your project. It cannot be undone.'
                : dialog?.kind === 'reset' ? 'All files go back to the starter project. Your changes will be lost.'
                  : 'Use / for folders, e.g. src/helpers/math.js'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {dialog?.kind === 'new' || dialog?.kind === 'rename' ? (
            <div>
              <label htmlFor="file-name" className="sr-only">File path</label>
              <input id="file-name" autoFocus value={nameInput} onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void confirmDialog(); } }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus:border-ring" />
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void confirmDialog(); }}
              className={dialog?.kind === 'delete' || dialog?.kind === 'reset' ? 'bg-destructive text-white hover:bg-destructive/90' : undefined}>
              {dialog?.kind === 'delete' ? 'Delete' : dialog?.kind === 'reset' ? 'Reset' : dialog?.kind === 'rename' ? 'Rename' : 'Create'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
