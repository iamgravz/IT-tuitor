'use client';

import { useEffect, useRef, useState } from 'react';
import Editor, { loader, type BeforeMount, type OnMount } from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import { Bot, Bug, FlaskConical, Gauge, Lightbulb, Shuffle } from 'lucide-react';
import { useWorkspace } from '@/components/shell/workspace';

// Monaco loads from this site (public/monaco, copied on install), never a CDN.
loader.config({ paths: { vs: '/monaco/vs' } });

export type CodeAction = 'explain' | 'fix' | 'optimize' | 'refactor' | 'tests' | 'ask';
export type Marker = { line: number; column: number; message: string; severity: 'error' | 'warning' | 'info' };

export const ACTIONS: { id: CodeAction; label: string; icon: typeof Bot }[] = [
  { id: 'explain', label: 'Explain', icon: Lightbulb },
  { id: 'fix', label: 'Fix', icon: Bug },
  { id: 'optimize', label: 'Optimize', icon: Gauge },
  { id: 'refactor', label: 'Refactor', icon: Shuffle },
  { id: 'tests', label: 'Generate tests', icon: FlaskConical },
  { id: 'ask', label: 'Ask NEXA', icon: Bot },
];

/** What each editor action asks NEXA. */
export const ACTION_PROMPTS: Record<Exclude<CodeAction, 'ask'>, string> = {
  explain: 'Explain this code step by step:',
  fix: 'Find the bug in this code, explain it, and show the fixed version:',
  optimize: 'How can I make this code faster or simpler? Show the improved version and why it is better:',
  refactor: 'Refactor this code for readability. Show the refactored version and list what changed:',
  tests: 'Write tests for this code with test() and expect() (the sandbox supports toBe, toEqual, toBeTruthy, toFalsy, toContain, toThrow):',
};

export function languageFor(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  return ({ js: 'javascript', mjs: 'javascript', cjs: 'javascript', ts: 'typescript', json: 'json', md: 'markdown', html: 'html', css: 'css', py: 'python', sql: 'sql' } as Record<string, string>)[ext ?? ''] ?? 'plaintext';
}

/** Resolves a CSS color (including oklch) to #rrggbb for Monaco's theme. */
function cssColor(varName: string, fallback: string): string {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    const c = document.createElement('canvas').getContext('2d');
    if (!c || !raw) return fallback;
    c.fillStyle = raw;
    c.fillRect(0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    return fallback;
  }
}

const defineTheme: BeforeMount = (monaco) => {
  const bg = cssColor('--code', '#0b0c0d');
  monaco.editor.defineTheme('nexa-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '7d8085', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'c3a6e8' },
      { token: 'string', foreground: '9fd8b0' },
      { token: 'number', foreground: 'e2c28a' },
      { token: 'type', foreground: '8fd2d8' },
    ],
    colors: {
      'editor.background': bg,
      'editor.lineHighlightBackground': '#ffffff08',
      'editorLineNumber.foreground': '#4d5054',
      'editorLineNumber.activeForeground': '#a6a9ad',
      'editorGutter.background': bg,
      'editor.selectionBackground': '#8fdcb430',
      'editorCursor.foreground': '#8fdcb4',
      'editorIndentGuide.background1': '#ffffff0d',
      'scrollbarSlider.background': '#ffffff14',
      'editorWidget.background': '#1a1b1d',
      'editorWidget.border': '#ffffff14',
    },
  });
};

export function CodeEditor({ path, value, onChange, onRun, onSave, onMarkers, onSelection, onAction, readOnly }: {
  path: string;
  value: string;
  onChange: (v: string) => void;
  onRun?: () => void;
  onSave?: () => void;
  onMarkers?: (m: Marker[]) => void;
  onSelection?: (text: string) => void;
  onAction?: (a: CodeAction, selection: string) => void;
  readOnly?: boolean;
}) {
  const { setEditor } = useWorkspace();
  const edRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const handlers = useRef({ onRun, onSave, onSelection, onAction });
  useEffect(() => { handlers.current = { onRun, onSave, onSelection, onAction }; });
  const [toolbar, setToolbar] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => () => setEditor(null), [setEditor]);

  const onMount: OnMount = (ed, monaco) => {
    edRef.current = ed;
    ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => handlers.current.onRun?.());
    ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => handlers.current.onSave?.());

    // Right-click menu: the same AI actions as the floating toolbar.
    ACTIONS.forEach((a, i) => {
      ed.addAction({
        id: `nexa.${a.id}`, label: `NEXA: ${a.label}`, contextMenuGroupId: '0_nexa', contextMenuOrder: i,
        run: (e) => {
          const sel = e.getSelection();
          const text = sel && !sel.isEmpty() ? e.getModel()?.getValueInRange(sel) ?? '' : e.getValue();
          handlers.current.onAction?.(a.id, text);
        },
      });
    });

    const place = () => {
      const sel = ed.getSelection();
      const text = sel && !sel.isEmpty() ? ed.getModel()?.getValueInRange(sel) ?? '' : '';
      handlers.current.onSelection?.(text);
      if (!sel || sel.isEmpty() || !text.trim()) { setToolbar(null); return; }
      const pos = ed.getScrolledVisiblePosition(sel.getStartPosition());
      if (!pos) { setToolbar(null); return; }
      setToolbar({ top: Math.max(4, pos.top - 34), left: Math.max(8, pos.left) });
    };
    ed.onDidChangeCursorSelection(place);
    ed.onDidScrollChange(() => { const s = ed.getSelection(); if (s && !s.isEmpty()) place(); });

    setEditor({
      insert: (code) => {
        const pos = ed.getPosition();
        if (!pos) return;
        ed.executeEdits('nexa', [{ range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column), text: code, forceMoveMarkers: true }]);
        ed.focus();
      },
      replaceSelection: (code) => {
        const sel = ed.getSelection();
        const model = ed.getModel();
        if (!model) return;
        const range = sel && !sel.isEmpty() ? sel : model.getFullModelRange();
        ed.executeEdits('nexa', [{ range, text: code, forceMoveMarkers: true }]);
        ed.focus();
      },
      hasSelection: () => { const s = ed.getSelection(); return Boolean(s && !s.isEmpty()); },
    });
  };

  function act(a: CodeAction) {
    const ed = edRef.current;
    const sel = ed?.getSelection();
    const text = ed && sel && !sel.isEmpty() ? ed.getModel()?.getValueInRange(sel) ?? '' : '';
    onAction?.(a, text);
    setToolbar(null);
  }

  return (
    <div className="relative h-full min-h-0">
      <Editor
        path={path}
        value={value}
        language={languageFor(path)}
        theme="nexa-dark"
        beforeMount={defineTheme}
        onMount={onMount}
        onChange={(v) => onChange(v ?? '')}
        onValidate={(markers) => onMarkers?.(markers.map((m) => ({
          line: m.startLineNumber, column: m.startColumn, message: m.message,
          severity: m.severity >= 8 ? 'error' : m.severity >= 4 ? 'warning' : 'info',
        })))}
        loading={<div className="flex h-full items-center justify-center font-mono text-xs text-muted-foreground">Loading editor…</div>}
        options={{
          readOnly,
          fontFamily: 'var(--font-geist-mono), ui-monospace, monospace',
          fontSize: 13,
          lineHeight: 20,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          tabSize: 2,
          renderLineHighlight: 'line',
          padding: { top: 12, bottom: 12 },
          automaticLayout: true,
          wordWrap: 'off',
          fixedOverflowWidgets: true,
          stickyScroll: { enabled: false },
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
        }}
      />
      {toolbar && onAction ? (
        <div
          role="toolbar"
          aria-label="AI actions for the selected code"
          className="absolute z-10 flex items-center gap-px rounded-md border border-border bg-popover p-0.5 shadow-lg shadow-black/40 motion-safe:animate-in motion-safe:fade-in-0"
          style={{ top: toolbar.top, left: toolbar.left }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {ACTIONS.filter((a) => a.id !== 'refactor' && a.id !== 'tests').map((a) => (
            <button key={a.id} type="button" onClick={() => act(a.id)}
              className="flex h-6 items-center gap-1 rounded px-1.5 text-[11.5px] text-muted-foreground hover:bg-accent hover:text-foreground">
              <a.icon className="size-3" aria-hidden="true" />{a.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
