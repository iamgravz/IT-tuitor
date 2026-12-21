import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import type { PromptContext } from './prompt';

/**
 * NEXA without an AI model (no ANTHROPIC_API_KEY, or AI turned off by an admin).
 * It does not pretend to be an LLM: it finds the most relevant passage in the real lesson
 * library, explains common code errors from a fixed table, and links to the lesson.
 */

type IndexedLesson = { title: string; href: string; subject: string; content: string };
let cache: { at: number; lessons: IndexedLesson[] } | null = null;

async function lessons(): Promise<IndexedLesson[]> {
  if (cache && Date.now() - cache.at < 60_000) return cache.lessons;
  const rows = await db
    .select({ title: schema.lesson.title, slug: schema.lesson.slug, content: schema.lesson.content, subject: schema.subject.title, subjectSlug: schema.subject.slug })
    .from(schema.lesson)
    .innerJoin(schema.courseModule, eq(schema.courseModule.id, schema.lesson.moduleId))
    .innerJoin(schema.subject, eq(schema.subject.id, schema.courseModule.subjectId))
    .orderBy(asc(schema.lesson.id));
  cache = { at: Date.now(), lessons: rows.map((r) => ({ title: r.title, href: `/subjects/${r.subjectSlug}/${r.slug}`, subject: r.subject, content: r.content })) };
  return cache.lessons;
}

const STOP = new Set(('the a an and or but is are was were be to of in on for with what why how when where which who does do did can could should would ' +
  'i me my you your it its this that these those there here about from into than then so if not no yes ano bakit paano ba na ng ang mga sa ko mo ka ako ' +
  'ito yan yun lang naman po explain tell please need want know use using').split(' '));

export function keywords(text: string): string[] {
  // Keep order (phrases matter) and drop duplicates.
  return tokens(text).filter((w, i, all) => w.length > 1 && !STOP.has(w) && all.indexOf(w) === i);
}

/** Split Markdown into blocks (paragraphs, lists, code fences), keeping fences whole. */
function blocks(md: string): string[] {
  const out: string[] = [];
  let buf: string[] = [];
  let inFence = false;
  for (const lineText of md.split('\n')) {
    if (lineText.trim().startsWith('```')) inFence = !inFence;
    if (!inFence && lineText.trim() === '') { if (buf.length) out.push(buf.join('\n')); buf = []; continue; }
    buf.push(lineText);
  }
  if (buf.length) out.push(buf.join('\n'));
  return out;
}

function tokens(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9#+]+/g) ?? [];
}

/** Whole-word matches only ("add" must not match "address"), each word capped so one repeated word cannot win. */
function score(text: string, words: string[], idf: (w: string) => number = () => 1): number {
  const counts = new Map<string, number>();
  for (const t of tokens(text)) counts.set(t, (counts.get(t) ?? 0) + 1);
  let total = 0;
  for (const w of words) {
    const n = counts.get(w) ?? 0;
    if (n) total += idf(w) * (1 + Math.min(4, n - 1) * 0.25);
  }
  // Phrases like "git add" or "left join" count extra when they appear together.
  const flat = ` ${tokens(text).join(' ')} `;
  for (let i = 0; i < words.length - 1; i++) {
    if (flat.includes(` ${words[i]} ${words[i + 1]} `)) total += 2 * (idf(words[i]) + idf(words[i + 1]));
  }
  return total;
}

export function bestPassage(content: string, words: string[]): string {
  const parts = blocks(content).filter((b) => !b.startsWith('# '));
  let best = 0;
  let bestScore = -1;
  parts.forEach((p, i) => {
    if (p.startsWith('```') || p.startsWith('#')) return;
    const s = score(p, words);
    if (s > bestScore) { bestScore = s; best = i; }
  });
  // The best paragraph, plus the next block when it is a code example or a list that continues it.
  const picked = [parts[best]];
  const next = parts[best + 1];
  if (next && (next.startsWith('```') || /^[-*\d]/.test(next.trim()))) picked.push(next);
  return picked.filter(Boolean).join('\n\n');
}

const ERROR_HINTS: [RegExp, string][] = [
  [/ReferenceError: (\w+) is not defined/, 'A **ReferenceError** means the name `$1` is used before it exists. Check the spelling, and that it is declared (`let`, `const`, `function`) in a scope the line can see.'],
  [/TypeError: Cannot read propert(?:y|ies) of (undefined|null)/, 'A **TypeError** like this means you used `.something` on a value that is `$1`. Log the value just before that line; usually an array index is out of range or data has not loaded yet.'],
  [/TypeError: (\S+) is not a function/, '`$1` is not a function at that moment. Check its spelling, and that you are calling a method on the right type (for example `.map` exists on arrays, not on objects).'],
  [/SyntaxError/, 'A **SyntaxError** means the code cannot even be parsed. Look at the line it names and the one before it: a missing bracket, quote or comma is the usual cause.'],
  [/RangeError: Maximum call stack/, 'A **RangeError: Maximum call stack** usually means a recursive function never reaches its base case. Check the condition that should stop the recursion.'],
  [/expected (.+?) but got (.+)/i, 'The test expected $1 but your function returned $2. Trace one input by hand through your code and compare at each step.'],
];

export async function offlineReply(question: string, ctx: PromptContext): Promise<string> {
  const errors = ctx.code?.errors ?? '';
  for (const [re, hint] of ERROR_HINTS) {
    const m = errors.match(re) ?? (ctx.code ? question.match(re) : null);
    if (m) {
      return [
        hint.replace(/\$(\d)/g, (_, i: string) => m[Number(i)] ?? ''),
        '',
        'Try this: add a `console.log` right before the failing line, run again, and compare what you see with what you expected.',
      ].join('\n');
    }
  }

  const words = keywords(`${question} ${ctx.selection ?? ''}`);
  if (words.length === 0) {
    return 'Tell me a little more: which topic or command are you asking about? For example "what does git add do" or "explain LEFT JOIN".';
  }
  const all = await lessons();
  // Rare words decide the topic; words in every lesson barely count.
  const df = new Map<string, number>();
  for (const l of all) {
    const set = new Set(tokens(`${l.title} ${l.content}`));
    for (const w of words) if (set.has(w)) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const idf = (w: string) => Math.log(1 + all.length / (1 + (df.get(w) ?? 0)));
  const ranked = all
    .map((l) => ({ l, s: score(l.title, words, idf) * 3 + score(l.content, words, idf) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);

  if (!ranked.length) {
    return [
      "I couldn't find that in the lesson library yet.",
      '',
      'Try asking with a keyword from the subject, like `JOIN`, `git merge`, `subnet` or `XSS`, or browse the subjects with **Ctrl+K**.',
    ].join('\n');
  }

  const top = ranked[0].l;
  const passage = bestPassage(top.content, words);
  const related = ranked.slice(1, 3).map((x) => `- [${x.l.title}](${x.l.href}) · ${x.l.subject}`);
  return [
    `From **${top.title}** (${top.subject}):`,
    '',
    passage,
    '',
    `Read the full lesson: [${top.title}](${top.href})`,
    ...(related.length ? ['', 'Related:', ...related] : []),
  ].join('\n');
}
