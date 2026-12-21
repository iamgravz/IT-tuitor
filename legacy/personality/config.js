// Settings for the tutor personality.
//
// Two layers:
//   admin   - what the institution allows (set once, in the admin panel)
//   student - what the student picks inside those limits (Settings page)
// resolveSettings() merges them into the effective settings for one session.

/** @typedef {import('./types.js').Tone} Tone */
/** @typedef {import('./types.js').Language} Language */
/** @typedef {import('./types.js').TutorEvent} TutorEvent */
/** @typedef {import('./types.js').AdminSettings} AdminSettings */
/** @typedef {import('./types.js').StudentSettings} StudentSettings */
/** @typedef {import('./types.js').Settings} Settings */

/** @type {readonly Tone[]} */
export const TONES = ['professional', 'chill', 'friendly', 'chaotic'];
/** @type {readonly Language[]} */
export const LANGUAGES = ['auto', 'en', 'tl', 'taglish'];

/** @type {readonly TutorEvent[]} */
export const EVENTS = [
  'correct', 'wrong', 'repeatMistake', 'struggling', 'improved',
  'perfect', 'highScore', 'lowScore', 'examComplete', 'thinking',
];

/** @type {Record<Tone, string>} */
export const TONE_LABELS = {
  professional: 'Professional',
  chill: 'Chill',
  friendly: 'Friendly',
  chaotic: 'Chaotic IT',
};

/** @type {Readonly<Required<AdminSettings>>} */
export const DEFAULT_ADMIN = Object.freeze({
  humorEnabled: true,
  defaultTone: 'friendly',
  allowedTones: [...TONES],
  language: 'auto',          // default language for students who have not picked one
  // Events that may get humor. An event left out still gets a plain line.
  humorEvents: [...EVENTS],
  // Extra lines written by the admin: { [event]: { en: [...], fil: [...] } }
  customLines: {},
  // If true, custom lines replace the built-in ones for that event instead of adding to them.
  customLinesReplace: false,
});

/** @type {Readonly<StudentSettings>} */
export const DEFAULT_STUDENT = Object.freeze({
  tone: null,       // null = use admin default
  language: null,   // null = use admin default
});

/**
 * The value if it is one of the allowed ones, otherwise the fallback.
 * @template {string} T
 * @param {unknown} value
 * @param {readonly T[]} allowed
 * @param {T} fallback
 * @returns {T}
 */
function pick(value, allowed, fallback) {
  return allowed.includes(/** @type {T} */ (value)) ? /** @type {T} */ (value) : fallback;
}

/**
 * @param {AdminSettings} [admin]
 * @returns {Required<AdminSettings>}
 */
export function resolveAdmin(admin = {}) {
  /** @type {Required<AdminSettings>} */
  const merged = { ...DEFAULT_ADMIN, ...admin };
  merged.allowedTones = (merged.allowedTones || []).filter((t) => TONES.includes(t));
  // Professional is always available: a student can always ask for a serious session.
  if (!merged.allowedTones.includes('professional')) merged.allowedTones.unshift('professional');
  merged.defaultTone = pick(merged.defaultTone, merged.allowedTones, merged.allowedTones.includes('friendly') ? 'friendly' : merged.allowedTones[0]);
  merged.language = pick(merged.language, LANGUAGES, 'auto');
  merged.humorEvents = (merged.humorEvents || []).filter((e) => EVENTS.includes(e));
  return merged;
}

/**
 * @param {AdminSettings} [admin]
 * @param {StudentSettings} [student]
 * @returns {Settings}
 */
export function resolveSettings(admin = {}, student = {}) {
  const a = resolveAdmin(admin);
  const s = { ...DEFAULT_STUDENT, ...student };

  let tone = pick(s.tone, a.allowedTones, a.defaultTone);
  // Humor switched off by the admin: keep the warmth, drop the jokes.
  if (!a.humorEnabled && tone !== 'professional') tone = 'chill';

  return {
    tone,
    language: pick(s.language, LANGUAGES, a.language),
    humorEvents: a.humorEvents,
    customLines: a.customLines || {},
    customLinesReplace: !!a.customLinesReplace,
    allowedTones: a.allowedTones,
  };
}
