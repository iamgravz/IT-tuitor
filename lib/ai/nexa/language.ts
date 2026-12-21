import type { Language, Variant } from './types';

// Language handling.
//
// The line bank has two variants: 'en' and 'fil' (Tagalog/Taglish).
// 'tl' and 'taglish' both use 'fil'. Technical terms stay in English in every variant.
// 'auto' looks at what the student wrote and matches it.

// Common Tagalog function words and particles. Short, high-frequency words
// are enough: a Taglish sentence almost always has a few of these.
// Words that are also English ("at", "may") are left out: "at all" is not Tagalog.
const TAGALOG_MARKERS = new Set<string>([
  'ang', 'ng', 'mga', 'sa', 'na', 'ay', 'ko', 'mo', 'ka', 'ako', 'ikaw', 'siya', 'kami', 'tayo',
  'kayo', 'sila', 'ito', 'iyan', 'yan', 'yun', 'yung', 'dito', 'diyan', 'doon', 'hindi', 'di', 'oo',
  'po', 'opo', 'lang', 'naman', 'din', 'rin', 'pa', 'ba', 'kasi', 'pero', 'kung', 'para', 'paano',
  'bakit', 'ano', 'sino', 'saan', 'kailan', 'ilan', 'gets', 'talaga', 'sige', 'wala', 'meron',
  'nga', 'pala', 'nalang', 'ganun', 'ganito', 'tapos', 'kaya', 'ulit', 'muna', 'sana', 'pag', 'nung',
  'gusto', 'alam', 'tama', 'mali', 'sobra', 'grabe', 'charot', 'diba', 'eh', 'kaso', 'ngayon',
]);


// Ratio of Tagalog marker words in the text. 0 = none, 1 = every word.
export function tagalogRatio(text = ''): number {
  const words = String(text).toLowerCase().match(/[a-zñ']+/g) || [];
  if (words.length === 0) return 0;
  const hits = words.filter((w) => TAGALOG_MARKERS.has(w)).length;
  return hits / words.length;
}

// Returns 'en' or 'fil'.
// history: recent student messages, newest last. Needs a little evidence before switching to 'fil'.
export function detectVariant(history: string[] | string = [], fallback: Variant = 'fil'): Variant {
  const texts = (Array.isArray(history) ? history : [history]).filter(Boolean).slice(-5);
  if (texts.length === 0) return fallback;
  const joined = texts.join(' ');
  const words = (joined.match(/[a-zA-Zñ']+/g) || []).length;
  if (words < 3) return fallback; // "git add" alone says nothing about language
  return tagalogRatio(joined) >= 0.12 ? 'fil' : 'en';
}

// Map a language setting to a line-bank variant.
export function variantFor(language: Language | null | undefined, history: string[] = [], autoFallback: Variant = 'fil'): Variant {
  switch (language) {
    case 'en': return 'en';
    case 'tl':
    case 'taglish': return 'fil';
    default: return detectVariant(history, autoFallback);
  }
}
