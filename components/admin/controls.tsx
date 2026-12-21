'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteWittyAction, setPublishedAction, setRoleAction, setSettingAction, setWittyActiveAction,
} from '@/app/(app)/admin/actions';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

type R = { ok: true } | { ok: false; error: string };

function useAction() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<R>, success?: string) => start(async () => {
    const r = await fn();
    if (!r.ok) toast.error(r.error);
    else if (success) toast.success(success);
  });
  return { pending, run };
}

/** A search box that writes ?q= (and keeps other params). */
export function SearchBox({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  return (
    <form role="search" className="relative w-full max-w-xs" onSubmit={(e) => {
      e.preventDefault();
      const next = new URLSearchParams(params);
      if (q) next.set('q', q); else next.delete('q');
      router.replace(`?${next.toString()}`);
    }}>
      <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-8 pl-8 text-[13px]" />
    </form>
  );
}

export function RoleSelect({ userId, role, self }: { userId: string; role: 'STUDENT' | 'ADMIN'; self: boolean }) {
  const { pending, run } = useAction();
  return (
    <select aria-label="Role" value={role} disabled={pending || self} title={self ? "You can't change your own role" : undefined}
      onChange={(e) => run(() => setRoleAction(userId, e.target.value as 'STUDENT' | 'ADMIN'), 'Role updated')}
      className="h-7 rounded-md border border-input bg-transparent px-2 font-mono text-[12px] disabled:opacity-60 dark:bg-input/30">
      <option value="STUDENT">STUDENT</option>
      <option value="ADMIN">ADMIN</option>
    </select>
  );
}

export function SettingSwitch({ setting, value, label }: { setting: string; value: boolean; label: string }) {
  const { pending, run } = useAction();
  const [on, setOn] = useState(value);
  return (
    <Switch checked={on} disabled={pending} aria-label={label}
      onCheckedChange={(v) => { setOn(v); run(() => setSettingAction(setting, v), `${label}: ${v ? 'on' : 'off'}`); }} />
  );
}

export function ToneSelect({ value }: { value: string }) {
  const { pending, run } = useAction();
  return (
    <select aria-label="Default humor mode for new students" defaultValue={value} disabled={pending}
      onChange={(e) => run(() => setSettingAction('nexa.defaultTone', e.target.value), 'Default humor mode saved')}
      className="h-8 rounded-md border border-input bg-transparent px-2 text-[13px] dark:bg-input/30">
      {['professional', 'chill', 'friendly', 'chaotic'].map((t) => <option key={t} value={t}>{t}</option>)}
    </select>
  );
}

export function PublishSwitch({ kind, id, value, title }: { kind: 'quiz' | 'exam' | 'challenge'; id: number; value: boolean; title: string }) {
  const { pending, run } = useAction();
  const [on, setOn] = useState(value);
  return <Switch checked={on} disabled={pending} aria-label={`Publish ${title}`} onCheckedChange={(v) => { setOn(v); run(() => setPublishedAction(kind, id, v)); }} />;
}

export function WittyRowControls({ id, active }: { id: number; active: boolean }) {
  const { pending, run } = useAction();
  const [on, setOn] = useState(active);
  return (
    <span className="flex items-center gap-2">
      <Switch checked={on} disabled={pending} aria-label={on ? 'Disable line' : 'Enable line'} onCheckedChange={(v) => { setOn(v); run(() => setWittyActiveAction(id, v)); }} />
      <button type="button" disabled={pending} onClick={() => run(() => deleteWittyAction(id), 'Line deleted')} aria-label="Delete line"
        className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /></button>
    </span>
  );
}
