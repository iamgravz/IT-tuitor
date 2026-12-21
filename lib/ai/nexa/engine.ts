// NEXA's reaction engine. It decides how NEXA reacts; the lesson (the explanation) comes from the question
// or the model. Target mix per reply: about 70% explanation, 20% encouragement, 10% humor, so humor lives
// in a short opener and an occasional one-line aside, never inside the explanation.
//
// Stateless: the caller passes what happened (streaks, repeated mistakes) from the database.

import { isSafe } from './guard';
import { LINES, TOPIC_ALIASES, TOPIC_ASIDES } from './lines';
import type { LinePool, Tone, TopicKey, TutorEvent, Variant } from './types';

/** Chance of a one-line aside after the explanation. */
const ASIDE_RATE: Record<Tone, number> = { professional: 0, chill: 0, friendly: 0.3, chaotic: 0.6 };
/** Chance that a Friendly reply opens plainly, so not every message is a punchline. */
const PLAIN_OPENER_RATE: Record<Tone, number> = { professional: 0, chill: 0, friendly: 0.35, chaotic: 0 };

export const THRESHOLDS = {
  struggleStreak: 3,      // wrong answers in a row before offering a review
  improveAfterMisses: 2,  // a correct answer after this many misses is an improvement
  improvePoints: 15,      // score jump, in points, that counts as improvement
  highScore: 85,
  lowScore: 60,
  strongTopic: 80,
  weakTopic: 70,
} as const;

export type Random = () => number;

export function normalizeTopic(topic: string | null | undefined): TopicKey | null {
  if (!topic) return null;
  const key = topic.trim().toLowerCase();
  if (Object.hasOwn(TOPIC_ALIASES, key)) return TOPIC_ALIASES[key];
  return Object.hasOwn(TOPIC_ASIDES, key) ? (key as TopicKey) : null;
}

/** The built-in lines, used when the database has none for a moment. */
export const builtInPool: LinePool = (event, tone, variant) => LINES[event][tone][variant];

function pickFrom(pool: string[], random: Random, avoid: readonly string[] = []): string {
  const safe = pool.filter((l) => l.trim() !== '' && isSafe(l));
  if (safe.length === 0) return '';
  const fresh = safe.filter((l) => !avoid.includes(l));
  const options = fresh.length ? fresh : safe;
  return options[Math.floor(random() * options.length) % options.length];
}

export type LineOptions = {
  tone: Tone;
  variant: Variant;
  pool?: LinePool;
  random?: Random;
  /** Lines shown recently, to avoid repeating them. */
  avoid?: readonly string[];
  /** Events the admin allows humor on; others get a Chill line. */
  humorEvents?: readonly TutorEvent[];
};

/** One opener line for a moment, in the right tone and language. */
export function line(event: TutorEvent, opts: LineOptions): { tone: Tone; text: string } {
  const random = opts.random ?? Math.random;
  const pool = opts.pool ?? builtInPool;
  let tone = opts.tone;
  if ((tone === 'friendly' || tone === 'chaotic') && opts.humorEvents && !opts.humorEvents.includes(event)) tone = 'chill';
  if (random() < PLAIN_OPENER_RATE[tone]) tone = 'chill';
  const text = pickFrom(pool(event, tone, opts.variant), random, opts.avoid)
    || pickFrom(builtInPool(event, tone, opts.variant), random, opts.avoid);
  return { tone, text };
}

export type QuestionAside = string | Partial<Record<Variant, string>>;

export type AnswerInput = {
  correct: boolean;
  topic?: string | null;
  explanation?: string;
  /** A joke written for this question; preferred over generic topic jokes. */
  aside?: QuestionAside | null;
  /** Wrong answers in a row before this one, in this session. */
  wrongStreak: number;
  /** How many times the student got this topic wrong before. */
  previousMissesOnTopic: number;
};

export type AnswerReaction = {
  event: TutorEvent;
  tone: Tone;
  opener: string;
  explanation: string;
  aside: string;
  /** The same topic was missed before: explain it a different way. */
  explainDifferently: boolean;
  /** Next steps to offer, as keys the UI turns into buttons. */
  actions: Array<'review' | 'easier' | 'ask'>;
  text: string;
};

export function reactToAnswer(input: AnswerInput, opts: LineOptions): AnswerReaction {
  const random = opts.random ?? Math.random;
  let event: TutorEvent;
  let explainDifferently = false;
  let actions: AnswerReaction['actions'] = [];

  if (input.correct) {
    event = input.wrongStreak >= THRESHOLDS.improveAfterMisses ? 'improved' : 'correct';
  } else {
    const streak = input.wrongStreak + 1;
    if (input.previousMissesOnTopic >= 1) {
      event = 'repeatMistake';
      explainDifferently = true;
    } else if (streak >= THRESHOLDS.struggleStreak) {
      event = 'struggling';
    } else {
      event = 'wrong';
    }
    if (streak >= THRESHOLDS.struggleStreak) actions = ['review', 'easier', 'ask'];
  }

  const opener = line(event, opts);
  let aside = '';
  // Asides follow the student's tone (a Friendly reply with a plain opener can still get one),
  // unless the admin turned humor off for this moment.
  const humorAllowed = !opts.humorEvents || opts.humorEvents.includes(event);
  if (humorAllowed && random() < ASIDE_RATE[opts.tone]) {
    if (!input.correct && input.aside) {
      const text = typeof input.aside === 'string' ? input.aside : (input.aside[opts.variant] ?? input.aside.en ?? input.aside.fil ?? '');
      if (text && isSafe(text)) aside = text;
    }
    if (!aside) {
      const key = normalizeTopic(input.topic);
      if (key) aside = pickFrom(TOPIC_ASIDES[key][input.correct ? 'correct' : 'wrong'][opts.variant], random);
    }
  }

  const explanation = input.explanation ?? '';
  return {
    event,
    tone: opener.tone,
    opener: opener.text,
    explanation,
    aside,
    explainDifferently,
    actions,
    text: [opener.text, explanation, aside].filter(Boolean).join('\n\n'),
  };
}

export type TopicResult = { topic: string; correct: number; total: number };

export type ResultSummary = {
  event: TutorEvent | null;
  percent: number;
  improved: boolean;
  completion: string;
  reaction: string;
  improvement: string;
  strong: string[];
  weak: string[];
};

/** NEXA's lines for a finished quiz or exam. The numbers themselves are shown plainly by the UI. */
export function summarizeResult(
  input: { score: number; total: number; topics: TopicResult[]; previousPercent?: number | null },
  opts: LineOptions,
): ResultSummary {
  const percent = input.total > 0 ? Math.round((input.score / input.total) * 100) : 0;
  const pct = (t: TopicResult) => (t.total > 0 ? (t.correct / t.total) * 100 : 0);
  const strong = input.topics.filter((t) => pct(t) >= THRESHOLDS.strongTopic).map((t) => t.topic);
  const weak = input.topics.filter((t) => pct(t) < THRESHOLDS.weakTopic).sort((a, b) => pct(a) - pct(b)).map((t) => t.topic);

  let event: TutorEvent | null = null;
  if (percent === 100) event = 'perfect';
  else if (percent >= THRESHOLDS.highScore) event = 'highScore';
  else if (percent < THRESHOLDS.lowScore) event = 'lowScore';

  const prev = input.previousPercent ?? null;
  const improved = prev != null && percent - prev >= THRESHOLDS.improvePoints;
  let improvement = '';
  if (improved) {
    const l = line('improved', opts);
    improvement = opts.tone === 'friendly' || opts.tone === 'chaotic'
      ? `${opts.variant === 'fil' ? `UY! From ${prev}% to ${percent}%? Character development! 😂🔥` : `From ${prev}% to ${percent}%!`} ${l.text}`
      : l.text;
  }

  return {
    event,
    percent,
    improved,
    completion: line('examComplete', opts).text,
    reaction: event ? line(event, opts).text : '',
    improvement,
    strong,
    weak,
  };
}
