import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { and, asc, desc, eq, gt, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { isSafe } from '@/lib/ai/nexa/guard';
import { db, schema } from '@/lib/db/client';
import { env, features } from '@/lib/env';
import { offlineReply } from './offline';
import { contextBlock, systemPrompt, type PromptContext } from './prompt';

/** What the browser may send. Everything is length-limited; the server loads lesson text itself. */
export const tutorRequestSchema = z.object({
  conversationId: z.number().int().positive().optional(),
  message: z.string().trim().min(1, 'Ask something first.').max(4000),
  context: z.object({
    kind: z.enum(['general', 'lesson', 'book', 'ide', 'challenge', 'quiz', 'exam', 'git']),
    title: z.string().max(200),
    subtitle: z.string().max(200).optional(),
    restriction: z.enum(['none', 'hints-only', 'locked']).optional(),
    ref: z.object({
      lessonId: z.number().int().positive().optional(),
      challengeSlug: z.string().max(100).optional(),
      bookSectionId: z.number().int().positive().optional(),
    }).optional(),
    code: z.object({
      fileName: z.string().max(200),
      language: z.string().max(40),
      content: z.string().max(40_000),
      selection: z.string().max(10_000).optional(),
      output: z.string().max(10_000).optional(),
      errors: z.string().max(10_000).optional(),
    }).optional(),
    selection: z.string().max(4000).optional(),
  }).default({ kind: 'general', title: 'General' }),
});
export type TutorRequest = z.infer<typeof tutorRequestSchema>;

export type TutorMode = 'claude' | 'offline' | 'locked';

/** Models that accept server-side refusal fallbacks with `fallbacks: "default"`. */
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);

const LOCKED_REPLY = 'NEXA is paused while your exam is in progress, so the result stays your own work. Good luck! 🍀 Ask me anything once you submit.';

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return client;
}

/** True while the student has an exam attempt open. Checked on the server; the browser cannot unlock NEXA. */
export async function examInProgress(userId: string): Promise<boolean> {
  const [row] = await db.select({ id: schema.examAttempt.id }).from(schema.examAttempt)
    .where(and(eq(schema.examAttempt.userId, userId), eq(schema.examAttempt.status, 'in_progress'), gt(schema.examAttempt.deadlineAt, new Date())))
    .limit(1);
  return Boolean(row);
}

async function settings(): Promise<{ aiEnabled: boolean }> {
  const rows = await db.select().from(schema.appSetting).where(inArray(schema.appSetting.key, ['nexa.aiEnabled']));
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { aiEnabled: map['nexa.aiEnabled'] !== false };
}

export async function tutorMode(userId: string): Promise<TutorMode> {
  if (await examInProgress(userId)) return 'locked';
  const { aiEnabled } = await settings();
  return features.claude && aiEnabled ? 'claude' : 'offline';
}

/** Emits only whole sentences that pass the humiliation guard; code fences pass through untouched. */
function guarded(source: AsyncIterable<string>): AsyncGenerator<string> {
  return (async function* () {
    let buf = '';
    let inFence = false;
    const flush = (text: string) => {
      const out: string[] = [];
      for (const part of text.split(/(?<=\n)/)) {
        if (part.trimStart().startsWith('```')) inFence = !inFence;
        if (inFence || part.trimStart().startsWith('```')) { out.push(part); continue; }
        out.push(part.split(/(?<=[.!?] )/).filter((s) => isSafe(s)).join(''));
      }
      return out.join('');
    };
    for await (const chunk of source) {
      buf += chunk;
      const cut = Math.max(buf.lastIndexOf('\n'), buf.lastIndexOf('. '), buf.lastIndexOf('! '), buf.lastIndexOf('? '));
      if (cut >= 0) {
        const ready = buf.slice(0, cut + 1);
        buf = buf.slice(cut + 1);
        const safe = flush(ready);
        if (safe) yield safe;
      }
    }
    if (buf) { const safe = flush(buf); if (safe) yield safe; }
  })();
}

async function* claudeStream(history: Anthropic.Beta.BetaMessageParam[], system: string, context: string): AsyncGenerator<string> {
  const model = env.ANTHROPIC_MODEL;
  const stream = anthropic().beta.messages.stream({
    model,
    max_tokens: 16000,
    // Chat: short, fast answers. The stable system prompt is cached; the context block changes per request.
    output_config: { effort: 'low' },
    system: [
      { type: 'text', text: system, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: context },
    ],
    messages: history,
    ...(FALLBACK_MODELS.has(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  });
  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') yield event.delta.text;
  }
  const final = await stream.finalMessage();
  if (final.stop_reason === 'refusal') yield "\n\nI can't help with that one. Let's get back to your IT topics.";
  if (final.stop_reason === 'max_tokens') yield '\n\n_(Reply cut short. Ask me to continue.)_';
}

type Prepared = {
  conversationId: number;
  mode: TutorMode;
  stream: AsyncGenerator<string>;
};

/**
 * Checks the exam lock, saves the question, and returns a stream of NEXA's reply.
 * The reply is saved when the stream finishes.
 */
export async function prepareTutorReply(userId: string, req: TutorRequest): Promise<Prepared> {
  const mode = await tutorMode(userId);

  // Conversation: reuse one the student owns, or start a new one titled by the question.
  let conversationId = req.conversationId;
  if (conversationId) {
    const [owned] = await db.select({ id: schema.tutorConversation.id }).from(schema.tutorConversation)
      .where(and(eq(schema.tutorConversation.id, conversationId), eq(schema.tutorConversation.userId, userId))).limit(1);
    if (!owned) conversationId = undefined;
  }
  if (!conversationId) {
    const [created] = await db.insert(schema.tutorConversation)
      .values({ userId, title: req.message.slice(0, 80) })
      .returning({ id: schema.tutorConversation.id });
    conversationId = created.id;
  }
  const convId = conversationId;

  const previous = await db.select({ role: schema.tutorMessage.role, content: schema.tutorMessage.content })
    .from(schema.tutorMessage).where(eq(schema.tutorMessage.conversationId, convId))
    .orderBy(desc(schema.tutorMessage.createdAt), desc(schema.tutorMessage.id)).limit(20);
  previous.reverse();
  await db.insert(schema.tutorMessage).values({ conversationId: convId, role: 'user', content: req.message });

  async function save(text: string) {
    await db.insert(schema.tutorMessage).values({ conversationId: convId, role: 'assistant', content: text || '…' });
    await db.update(schema.tutorConversation).set({ updatedAt: new Date() }).where(eq(schema.tutorConversation.id, convId));
  }

  if (mode === 'locked') {
    return { conversationId: convId, mode, stream: (async function* () { yield LOCKED_REPLY; await save(LOCKED_REPLY); })() };
  }

  const [prof] = await db.select({ tone: schema.profile.humorMode, language: schema.profile.language })
    .from(schema.profile).where(eq(schema.profile.userId, userId)).limit(1);
  const ctx: PromptContext = { ...req.context, restriction: req.context.kind === 'quiz' ? 'hints-only' : req.context.restriction };

  // The lesson text comes from the database, not from the browser.
  if (req.context.ref?.lessonId) {
    const [l] = await db.select({ content: schema.lesson.content }).from(schema.lesson).where(eq(schema.lesson.id, req.context.ref.lessonId)).limit(1);
    if (l) ctx.lessonExcerpt = l.content;
  } else if (req.context.ref?.bookSectionId) {
    const [s] = await db.select({ content: schema.bookSection.content }).from(schema.bookSection).where(eq(schema.bookSection.id, req.context.ref.bookSectionId)).limit(1);
    if (s) ctx.lessonExcerpt = s.content;
  }

  const recentMisses = await db.select({ topic: schema.question.topic }).from(schema.quizAnswer)
    .innerJoin(schema.quizAttempt, eq(schema.quizAttempt.id, schema.quizAnswer.attemptId))
    .innerJoin(schema.question, eq(schema.question.id, schema.quizAnswer.questionId))
    .where(and(eq(schema.quizAttempt.userId, userId), eq(schema.quizAnswer.correct, false)))
    .orderBy(desc(schema.quizAttempt.startedAt)).limit(10);
  ctx.weakTopics = [...new Set(recentMisses.map((m) => m.topic))].slice(0, 4);

  const tone = prof?.tone ?? 'friendly';
  const language = prof?.language ?? 'auto';

  const source = async function* (): AsyncGenerator<string> {
    let text = '';
    try {
      if (mode === 'claude') {
        const history: Anthropic.Beta.BetaMessageParam[] = [...previous, { role: 'user' as const, content: req.message }]
          .map((m) => ({ role: m.role, content: m.content }));
        for await (const piece of guarded(claudeStream(history, systemPrompt(tone, language), contextBlock(ctx)))) {
          text += piece;
          yield piece;
        }
      } else {
        text = await offlineReply(req.message, ctx);
        yield text;
      }
    } catch (error) {
      // Keep the student moving: explain plainly, then fall back to the lesson library.
      let note = 'The AI service had a hiccup, so here is what the lesson library says.';
      if (error instanceof Anthropic.RateLimitError) note = 'NEXA is getting a lot of questions right now. Here is what the lesson library says meanwhile.';
      else if (error instanceof Anthropic.AuthenticationError) console.error('[nexa] Anthropic authentication failed: check ANTHROPIC_API_KEY.');
      else if (error instanceof Anthropic.APIError) console.error(`[nexa] Anthropic API error ${error.status}: ${error.message}`);
      else console.error('[nexa] tutor stream failed', error);
      const fallback = `${text ? '\n\n' : ''}_${note}_\n\n${await offlineReply(req.message, ctx)}`;
      text += fallback;
      yield fallback;
    }
    await save(text);
  };

  return { conversationId: convId, mode, stream: source() };
}

/** The student's conversations, newest first. */
export async function listConversations(userId: string) {
  return db.select({ id: schema.tutorConversation.id, title: schema.tutorConversation.title, updatedAt: schema.tutorConversation.updatedAt })
    .from(schema.tutorConversation).where(eq(schema.tutorConversation.userId, userId))
    .orderBy(desc(schema.tutorConversation.updatedAt)).limit(30);
}

export async function conversationMessages(userId: string, conversationId: number) {
  const [owned] = await db.select({ id: schema.tutorConversation.id, title: schema.tutorConversation.title }).from(schema.tutorConversation)
    .where(and(eq(schema.tutorConversation.id, conversationId), eq(schema.tutorConversation.userId, userId))).limit(1);
  if (!owned) return null;
  const messages = await db.select({ id: schema.tutorMessage.id, role: schema.tutorMessage.role, content: schema.tutorMessage.content })
    .from(schema.tutorMessage).where(eq(schema.tutorMessage.conversationId, conversationId))
    .orderBy(asc(schema.tutorMessage.createdAt), asc(schema.tutorMessage.id));
  return { ...owned, messages };
}
