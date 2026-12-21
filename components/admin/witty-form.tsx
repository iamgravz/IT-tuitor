'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { addWittyAction } from '@/app/(app)/admin/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const CONTEXTS = ['correct_answer', 'wrong_answer', 'repeat_mistake', 'struggling', 'improved', 'perfect', 'high_score', 'low_score', 'exam_complete', 'code_pass', 'code_fail', 'thinking'] as const;
const CATEGORIES = ['general', 'git', 'sql', 'networking', 'security', 'programming'] as const;
const sel = 'h-8 rounded-md border border-input bg-transparent px-2 text-[12.5px] dark:bg-input/30';

export function WittyForm() {
  const [v, setV] = useState({ category: 'general' as (typeof CATEGORIES)[number], context: 'wrong_answer' as (typeof CONTEXTS)[number], response: '', language: 'fil' as 'en' | 'fil', humorLevel: 'friendly' as 'professional' | 'chill' | 'friendly' | 'chaotic' });
  const [pending, start] = useTransition();
  return (
    <form className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await addWittyAction(v);
        if (!r.ok) { toast.error(r.error); return; }
        toast.success('Line added. NEXA picks it up within a minute.');
        setV((x) => ({ ...x, response: '' }));
      });
    }}>
      <Input value={v.response} onChange={(e) => setV({ ...v, response: e.target.value })} placeholder="New line, e.g. Bug found. Character development unlocked. 🔧" aria-label="New line" maxLength={300} className="h-8 min-w-60 flex-1 text-[13px]" />
      <select aria-label="Moment" className={sel} value={v.context} onChange={(e) => setV({ ...v, context: e.target.value as typeof v.context })}>{CONTEXTS.map((c) => <option key={c}>{c}</option>)}</select>
      <select aria-label="Humor mode" className={sel} value={v.humorLevel} onChange={(e) => setV({ ...v, humorLevel: e.target.value as typeof v.humorLevel })}>{['professional', 'chill', 'friendly', 'chaotic'].map((c) => <option key={c}>{c}</option>)}</select>
      <select aria-label="Language" className={sel} value={v.language} onChange={(e) => setV({ ...v, language: e.target.value as 'en' | 'fil' })}><option value="fil">fil</option><option value="en">en</option></select>
      <select aria-label="Category" className={sel} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as typeof v.category })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      <Button size="sm" type="submit" disabled={pending || v.response.trim().length < 3}>Add</Button>
    </form>
  );
}
