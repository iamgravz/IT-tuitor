import 'server-only';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import type { LinePool, Tone, TutorEvent, Variant } from '@/lib/ai/nexa/types';

// The admin-editable witty response library, as NEXA's line pool. Cached briefly per server instance:
// an admin's change shows up within a minute. An empty slot falls back to the built-in lines.

const CONTEXT: Record<TutorEvent, string> = {
  correct: 'correct_answer', wrong: 'wrong_answer', repeatMistake: 'repeat_mistake', struggling: 'struggling', improved: 'improved',
  perfect: 'perfect', highScore: 'high_score', lowScore: 'low_score', examComplete: 'exam_complete', thinking: 'thinking',
  codePass: 'code_pass', codeFail: 'code_fail',
};

let cache: { at: number; pool: LinePool; humor: boolean } | null = null;

export function invalidateLines() {
  cache = null;
}

export async function linePool(): Promise<{ pool: LinePool; humor: boolean }> {
  if (cache && Date.now() - cache.at < 60_000) return cache;
  const [rows, [humorRow]] = await Promise.all([
    db.select({ context: schema.wittyResponse.context, response: schema.wittyResponse.response, language: schema.wittyResponse.language, tone: schema.wittyResponse.humorLevel })
      .from(schema.wittyResponse).where(eq(schema.wittyResponse.active, true)),
    db.select().from(schema.appSetting).where(eq(schema.appSetting.key, 'nexa.humorEnabled')),
  ]);
  const map = new Map<string, string[]>();
  for (const r of rows) {
    const k = `${r.context}|${r.tone}|${r.language}`;
    map.set(k, [...(map.get(k) ?? []), r.response]);
  }
  const pool: LinePool = (event: TutorEvent, tone: Tone, variant: Variant) => map.get(`${CONTEXT[event]}|${tone}|${variant}`) ?? [];
  cache = { at: Date.now(), pool, humor: humorRow?.value !== false };
  return cache;
}
