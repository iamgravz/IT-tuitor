'use client';

import { useState, useTransition } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteQuestionAction, saveQuestionAction, type QuestionInput } from '@/app/(app)/admin/actions';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { TYPE_LABELS, type QuestionType } from '@/lib/grading';
import { cn } from '@/lib/utils';

const ALWAYS_CHOICE: QuestionType[] = ['multiple_choice', 'true_false', 'scenario', 'multiple_select'];
const NEVER_CHOICE: QuestionType[] = ['identification', 'sql', 'git_command'];

export type EditableQuestion = QuestionInput & { id: number };

const BLANK: QuestionInput = {
  subjectId: 0, topic: '', type: 'multiple_choice', prompt: '', code: null, options: ['', '', '', ''], answer: 0,
  explanation: '', hint: null, difficulty: 'beginner', points: 1,
};

const sel = 'h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm dark:bg-input/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function QuestionEditor({ subjects, question }: { subjects: Array<{ id: number; title: string }>; question?: EditableQuestion }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState<QuestionInput>(() => question ?? { ...BLANK, subjectId: subjects[0]?.id ?? 0 });
  const [accepted, setAccepted] = useState(() => (Array.isArray(question?.answer) && question.answer.every((a) => typeof a === 'string') ? (question.answer as string[]).join('\n') : ''));
  const [pending, start] = useTransition();
  const type = q.type as QuestionType;
  const choice = ALWAYS_CHOICE.includes(type) || (!NEVER_CHOICE.includes(type) && Boolean(q.options?.length));
  const multi = type === 'multiple_select';
  const opts = q.options ?? [];
  const set = <K extends keyof QuestionInput>(k: K, v: QuestionInput[K]) => setQ((x) => ({ ...x, [k]: v }));

  const changeType = (t: QuestionType) => setQ((x) => {
    if (t === 'true_false') return { ...x, type: t, options: ['True', 'False'], answer: 0 };
    if (t === 'multiple_select') return { ...x, type: t, options: x.options?.length ? x.options : ['', '', '', ''], answer: [] as unknown as number[] };
    if (NEVER_CHOICE.includes(t)) return { ...x, type: t, options: null, answer: [] as unknown as string[] };
    if (ALWAYS_CHOICE.includes(t)) return { ...x, type: t, options: x.options?.length ? x.options : ['', '', '', ''], answer: typeof x.answer === 'number' ? x.answer : 0 };
    return { ...x, type: t };
  });

  const save = () => start(async () => {
    const options = choice ? opts.map((o) => o.trim()).filter(Boolean) : null;
    const answer = choice ? q.answer : accepted.split('\n').map((s) => s.trim()).filter(Boolean);
    const r = await saveQuestionAction(question?.id ?? null, { ...q, options, answer: answer as QuestionInput['answer'] });
    if (!r.ok) { toast.error(r.error); return; }
    toast.success(question ? 'Question updated' : 'Question added');
    setOpen(false);
    if (!question) { setQ({ ...BLANK, subjectId: q.subjectId }); setAccepted(''); }
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {question ? <Button variant="ghost" size="sm" aria-label="Edit question"><Pencil /></Button> : <Button size="sm"><Plus /> New question</Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{question ? `Edit question #${question.id}` : 'New question'}</DialogTitle>
          <DialogDescription>Answers are checked on the server and never sent to students before they answer.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="q-subject">Subject</Label>
              <select id="q-subject" className={sel} value={q.subjectId} onChange={(e) => set('subjectId', Number(e.target.value))}>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="q-topic">Topic</Label>
              <Input id="q-topic" value={q.topic} onChange={(e) => set('topic', e.target.value)} placeholder="Staging area" maxLength={80} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="q-type">Type</Label>
              <select id="q-type" className={sel} value={q.type} onChange={(e) => changeType(e.target.value as QuestionType)}>
                {(Object.keys(TYPE_LABELS) as QuestionType[]).map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-diff">Difficulty</Label>
              <select id="q-diff" className={sel} value={q.difficulty} onChange={(e) => set('difficulty', e.target.value as QuestionInput['difficulty'])}>
                <option value="beginner">beginner</option><option value="intermediate">intermediate</option><option value="advanced">advanced</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-points">Points</Label>
              <Input id="q-points" type="number" min={1} max={10} value={q.points} onChange={(e) => set('points', Number(e.target.value) || 1)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-prompt">Prompt <span className="font-normal text-muted-foreground">(Markdown)</span></Label>
            <Textarea id="q-prompt" rows={3} value={q.prompt} onChange={(e) => set('prompt', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-code">Code <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="q-code" rows={3} value={q.code ?? ''} onChange={(e) => set('code', e.target.value || null)} className="font-mono text-[12.5px]" spellCheck={false} />
          </div>

          {!ALWAYS_CHOICE.includes(type) && !NEVER_CHOICE.includes(type) ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={choice} onChange={(e) => setQ((x) => ({ ...x, options: e.target.checked ? ['', '', '', ''] : null, answer: e.target.checked ? 0 : ([] as unknown as string[]) }))} />
              Students answer by choosing an option
            </label>
          ) : null}

          {choice ? (
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium">Options <span className="font-normal text-muted-foreground">({multi ? 'tick every correct one' : 'pick the correct one'})</span></legend>
              {opts.map((o, i) => {
                const checked = multi ? Array.isArray(q.answer) && (q.answer as number[]).includes(i) : q.answer === i;
                return (
                  <div key={i} className="flex items-center gap-2">
                    <input type={multi ? 'checkbox' : 'radio'} name="q-correct" checked={checked} aria-label={`Option ${i + 1} is correct`}
                      onChange={() => set('answer', multi
                        ? ((checked ? (q.answer as number[]).filter((x) => x !== i) : [...((q.answer as number[]) ?? []), i].sort()) as QuestionInput['answer'])
                        : i)} />
                    <Input value={o} aria-label={`Option ${i + 1}`} disabled={type === 'true_false'}
                      onChange={(e) => set('options', opts.map((x, j) => (j === i ? e.target.value : x)))} className={cn('h-8', checked && 'border-success/50')} />
                    {type !== 'true_false' && opts.length > 2 ? (
                      <Button type="button" variant="ghost" size="sm" aria-label={`Remove option ${i + 1}`}
                        onClick={() => setQ((x) => ({ ...x, options: opts.filter((_, j) => j !== i), answer: multi ? ([] as unknown as number[]) : 0 }))}><Trash2 /></Button>
                    ) : null}
                  </div>
                );
              })}
              {type !== 'true_false' && opts.length < 8 ? <Button type="button" variant="ghost" size="sm" onClick={() => set('options', [...opts, ''])}><Plus /> Option</Button> : null}
            </fieldset>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="q-accepted">Accepted answers <span className="font-normal text-muted-foreground">(one per line; case, spacing and a trailing ; are ignored)</span></Label>
              <Textarea id="q-accepted" rows={3} value={accepted} onChange={(e) => setAccepted(e.target.value)} className="font-mono text-[12.5px]" spellCheck={false} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="q-expl">Explanation</Label>
            <Textarea id="q-expl" rows={2} value={q.explanation} onChange={(e) => set('explanation', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-hint">Hint <span className="font-normal text-muted-foreground">(quizzes only)</span></Label>
            <Input id="q-hint" value={q.hint ?? ''} onChange={(e) => set('hint', e.target.value || null)} maxLength={500} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save question'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteQuestion({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="ghost" size="sm" aria-label="Delete question"><Trash2 /></Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete question #{id}?</AlertDialogTitle>
          <AlertDialogDescription>It is removed from every quiz and exam. Questions students already answered can&apos;t be deleted.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={() => start(async () => {
            const r = await deleteQuestionAction(id);
            if (r.ok) toast.success('Deleted'); else toast.error(r.error);
          })}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
