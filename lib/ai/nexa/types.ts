// NEXA personality types. Pure: no imports from the server or the database.

export type Tone = 'professional' | 'chill' | 'friendly' | 'chaotic';
export type Language = 'auto' | 'en' | 'tl' | 'taglish';
/** A line-bank variant. 'fil' covers Tagalog and Taglish; technical terms stay in English in both. */
export type Variant = 'en' | 'fil';

export type TutorEvent =
  | 'correct' | 'wrong' | 'repeatMistake' | 'struggling' | 'improved'
  | 'perfect' | 'highScore' | 'lowScore' | 'examComplete' | 'thinking'
  | 'codePass' | 'codeFail';

export type TopicKey = 'git' | 'database' | 'networking' | 'security' | 'programming';

export type LinesByVariant = { en: string[]; fil: string[] };

export const TONES: readonly Tone[] = ['professional', 'chill', 'friendly', 'chaotic'];
export const TONE_LABELS: Record<Tone, string> = {
  professional: 'Professional',
  chill: 'Chill',
  friendly: 'Friendly',
  chaotic: 'Chaotic IT',
};
export const TONE_DESCRIPTIONS: Record<Tone, string> = {
  professional: 'Concise and academic. No jokes. For serious review.',
  chill: 'Warm, minimal humor.',
  friendly: 'The default: helpful IT senior energy, a joke now and then.',
  chaotic: 'More memes, more drama. The lesson stays complete.',
};

/** witty_response.context values and the engine events they feed. */
export const CONTEXT_TO_EVENT = {
  correct_answer: 'correct',
  wrong_answer: 'wrong',
  repeat_mistake: 'repeatMistake',
  struggling: 'struggling',
  improved: 'improved',
  perfect: 'perfect',
  high_score: 'highScore',
  low_score: 'lowScore',
  exam_complete: 'examComplete',
  code_pass: 'codePass',
  code_fail: 'codeFail',
  thinking: 'thinking',
} as const satisfies Record<string, TutorEvent>;

export type WittyContext = keyof typeof CONTEXT_TO_EVENT;

export const EVENT_TO_CONTEXT = Object.fromEntries(
  Object.entries(CONTEXT_TO_EVENT).map(([c, e]) => [e, c]),
) as Record<TutorEvent, WittyContext>;

/** Lines for one moment, chosen by the caller (database lines, built-in lines, or both). */
export type LinePool = (event: TutorEvent, tone: Tone, variant: Variant) => string[];
