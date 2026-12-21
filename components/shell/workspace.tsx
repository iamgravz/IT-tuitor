'use client';

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

/** What NEXA can see. Pages publish it; the panel and the tutor send it with each question. */
export type NexaContextInfo = {
  kind: 'general' | 'lesson' | 'book' | 'ide' | 'challenge' | 'quiz' | 'exam' | 'git';
  title: string;
  subtitle?: string;
  /** Exams: NEXA must not help. Quizzes in progress: hints only. */
  restriction?: 'none' | 'hints-only' | 'locked';
  /** Ids the server uses to load the real content (it never trusts text from the browser for grading). */
  ref?: { lessonId?: number; challengeSlug?: string; bookSectionId?: number };
  /** Live editor state from the IDE or a challenge. */
  code?: { fileName: string; language: string; content: string; selection?: string; output?: string; errors?: string };
  /** A paragraph or snippet the student selected. */
  selection?: string;
};

export type Crumb = { label: string; href?: string };

/** Lets NEXA put code into the open editor (IDE and challenges register one). */
export type EditorBridge = { insert: (code: string) => void; replaceSelection: (code: string) => void; hasSelection: () => boolean };

type Pending = { id: number; text: string };

type Workspace = {
  crumbs: Crumb[] | null;
  setCrumbs: (c: Crumb[] | null) => void;
  nexa: NexaContextInfo;
  setNexa: (c: NexaContextInfo | null) => void;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  /** Opens the NEXA panel (or the tutor on phones) and sends a question. */
  askNexa: (text: string) => void;
  pending: Pending | null;
  clearPending: (id: number) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  editor: EditorBridge | null;
  setEditor: (e: EditorBridge | null) => void;
};

const GENERAL: NexaContextInfo = { kind: 'general', title: 'General' };
const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace(): Workspace {
  const ctx = use(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace needs <WorkspaceProvider>');
  return ctx;
}

function readFlag(name: 'sidebar' | 'nexa', on: string): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset[name] === on;
}

function writeFlag(name: 'sidebar' | 'nexa', value: string) {
  document.documentElement.dataset[name] = value;
  try { localStorage.setItem(`nexa:${name}`, value); } catch { /* private mode: not remembered */ }
}


export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [crumbs, setCrumbs] = useState<Crumb[] | null>(null);
  const [nexa, setNexaState] = useState<NexaContextInfo>(GENERAL);
  // The layout itself follows the <html> data attributes (CSS), so these only drive labels and toggles.
  const [collapsed, setCollapsedState] = useState(false);
  const [panelOpen, setPanelOpenState] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [editor, setEditor] = useState<EditorBridge | null>(null);

  const setCollapsed = useCallback((v: boolean) => { setCollapsedState(v); writeFlag('sidebar', v ? 'collapsed' : 'expanded'); }, []);
  const setPanelOpen = useCallback((v: boolean) => { setPanelOpenState(v); writeFlag('nexa', v ? 'open' : 'closed'); }, []);
  const setNexa = useCallback((c: NexaContextInfo | null) => setNexaState(c ?? GENERAL), []);
  const askNexa = useCallback((text: string) => {
    setPending({ id: Date.now(), text });
    setPanelOpen(true);
  }, [setPanelOpen]);
  const clearPending = useCallback((id: number) => setPending((p) => (p?.id === id ? null : p)), []);

  useEffect(() => {
    // Sync with what the inline layout script applied before paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsedState(readFlag('sidebar', 'collapsed'));
    setPanelOpenState(readFlag('nexa', 'open'));
  }, []);

  // Ctrl/Cmd+K opens the palette, Ctrl/Cmd+B toggles the sidebar, Ctrl/Cmd+J toggles NEXA.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const key = e.key.toLowerCase();
      if (key === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); }
      if (key === 'b' && !(e.target as HTMLElement)?.closest?.('.cm-editor, .monaco-editor')) {
        e.preventDefault(); setCollapsed(!readFlag('sidebar', 'collapsed'));
      }
      if (key === 'j') { e.preventDefault(); setPanelOpen(!readFlag('nexa', 'open')); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCollapsed, setPanelOpen]);

  const value = useMemo<Workspace>(() => ({
    crumbs, setCrumbs, nexa, setNexa, panelOpen, setPanelOpen, askNexa, pending, clearPending,
    collapsed, setCollapsed, paletteOpen, setPaletteOpen, editor, setEditor,
  }), [crumbs, nexa, setNexa, panelOpen, setPanelOpen, askNexa, pending, clearPending, collapsed, setCollapsed, paletteOpen, editor]);

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>;
}

/** Place in a page to name it in the top bar, e.g. Subjects / Git & GitHub / Branching. */
export function PageCrumbs({ items }: { items: Crumb[] }) {
  const { setCrumbs } = useWorkspace();
  const key = JSON.stringify(items);
  useEffect(() => {
    setCrumbs(JSON.parse(key) as Crumb[]);
    return () => setCrumbs(null);
  }, [key, setCrumbs]);
  return null;
}

/** Place in a page to tell NEXA what the student is looking at. */
export function NexaContext({ value }: { value: NexaContextInfo }) {
  const { setNexa } = useWorkspace();
  const key = JSON.stringify(value);
  useEffect(() => {
    setNexa(JSON.parse(key) as NexaContextInfo);
    return () => setNexa(null);
  }, [key, setNexa]);
  return null;
}
