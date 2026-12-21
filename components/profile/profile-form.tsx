'use client';

import { useMemo, useState, useTransition } from 'react';
import { Bot } from 'lucide-react';
import { toast } from 'sonner';
import { saveProfile, type ProfileInput } from '@/app/(app)/profile/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { line } from '@/lib/ai/nexa/engine';
import { variantFor } from '@/lib/ai/nexa/language';
import { TONE_DESCRIPTIONS, TONE_LABELS, TONES, type Tone } from '@/lib/ai/nexa/types';
import { authClient } from '@/lib/auth/client';
import { cn } from '@/lib/utils';

const LANGS: Array<{ id: ProfileInput['language']; label: string; hint: string }> = [
  { id: 'auto', label: 'Auto', hint: 'Follows how you write' },
  { id: 'taglish', label: 'Taglish', hint: 'Mixed, tech terms in English' },
  { id: 'en', label: 'English', hint: '' },
  { id: 'tl', label: 'Tagalog', hint: 'Tech terms stay English' },
];

/** A tiny deterministic random source, so the preview line only changes when asked. */
function seeded(seed: number): () => number {
  let r = (seed * 9301 + 49297) % 233280;
  return () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
}

export function ProfileForm({ initial, email }: { initial: ProfileInput; email: string }) {
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof ProfileInput>(k: K, val: ProfileInput[K]) => setV((x) => ({ ...x, [k]: val }));
  const [seed, setSeed] = useState(0);

  // A sample of NEXA's voice in the chosen mode; deterministic per seed so it doesn't flicker.
  const sample = useMemo(() => {
    const random = seeded(seed);
    return line('correct', { tone: v.humorMode as Tone, variant: variantFor(v.language, [], 'fil'), random }).text;
  }, [v.humorMode, v.language, seed]);

  const save = () => start(async () => {
    const r = await saveProfile(v);
    if (r.ok) toast.success('Saved');
    else toast.error(r.error);
  });

  return (
    <form className="space-y-8" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <section className="space-y-4">
        <h2 className="eyebrow">profile</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="name" label="Name"><Input id="name" value={v.name} onChange={(e) => set('name', e.target.value)} maxLength={80} required autoComplete="name" /></Field>
          <Field id="email" label="Email"><Input id="email" value={email} disabled /></Field>
          <Field id="program" label="Program"><Input id="program" value={v.program} onChange={(e) => set('program', e.target.value)} placeholder="BSIT" maxLength={80} /></Field>
          <Field id="year" label="Year level">
            <select id="year" value={v.yearLevel ?? ''} onChange={(e) => set('yearLevel', e.target.value ? Number(e.target.value) : null)}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm dark:bg-input/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <option value="">Not set</option>
              {[1, 2, 3, 4, 5, 6].map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </Field>
        </div>
        <Field id="bio" label="Bio"><Textarea id="bio" value={v.bio} onChange={(e) => set('bio', e.target.value)} rows={3} maxLength={500} placeholder="What are you learning right now?" /></Field>
      </section>

      <section className="space-y-4" id="settings">
        <h2 className="eyebrow">NEXA</h2>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Humor mode</legend>
          <div role="radiogroup" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TONES.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={v.humorMode === t} onClick={() => set('humorMode', t)}
                className={cn('rounded-md border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  v.humorMode === t ? 'border-primary/60 bg-primary/10' : 'border-border hover:bg-accent/40')}>
                <span className="block text-sm font-medium">{TONE_LABELS[t]}</span>
                <span className="block text-[12.5px] text-muted-foreground">{TONE_DESCRIPTIONS[t]}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Language</legend>
          <div role="radiogroup" className="flex flex-wrap gap-2">
            {LANGS.map((l) => (
              <button key={l.id} type="button" role="radio" aria-checked={v.language === l.id} onClick={() => set('language', l.id)} title={l.hint}
                className={cn('rounded-md border px-3 py-1.5 text-sm', v.language === l.id ? 'border-primary/60 bg-primary/10' : 'border-border hover:bg-accent/40')}>
                {l.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex items-start gap-2 rounded-md border border-border bg-card px-3 py-2.5 text-[13px]" aria-live="polite">
          <Bot className="mt-0.5 size-3.5 shrink-0 text-nexa" aria-hidden="true" />
          <span className="flex-1"><span className="font-mono text-[11px] text-muted-foreground">preview · correct answer </span><br />{sample}</span>
          <button type="button" className="text-[12px] text-muted-foreground hover:text-foreground" onClick={() => setSeed((s) => s + 1)}>another</button>
        </div>
      </section>

      <div className="flex justify-end border-t border-border pt-4">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</Button>
      </div>
    </form>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

/** Password change through Better Auth; other sessions are signed out. */
export function PasswordForm() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [pending, start] = useTransition();
  const submit = () => start(async () => {
    if (next.length < 8) { toast.error('Use at least 8 characters.'); return; }
    const { error } = await authClient.changePassword({ currentPassword: cur, newPassword: next, revokeOtherSessions: true });
    if (error) { toast.error(error.message ?? 'Could not change the password.'); return; }
    setCur(''); setNext('');
    toast.success('Password changed. Other devices were signed out.');
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <h2 className="eyebrow">security</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="cur-pw" label="Current password"><Input id="cur-pw" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required /></Field>
        <Field id="new-pw" label="New password"><Input id="new-pw" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required /></Field>
      </div>
      <div className="flex justify-end"><Button type="submit" variant="outline" disabled={pending || !cur || !next}>Change password</Button></div>
    </form>
  );
}
