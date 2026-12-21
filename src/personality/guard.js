// Guard against humiliating phrasing.
//
// Use it on anything the tutor says that was not picked from the vetted line bank:
// LLM replies and admin-written custom lines.
// The rule: joke about the bug, never about the student.

const BANNED_PATTERNS = [
  /\bang\s+dali\s+lang\b/i,               // "Ang dali lang niyan."
  /\bbakit\s+hindi\s+mo\s+alam\b/i,       // "Bakit hindi mo alam?"
  /\bbasic\s+lang\b/i,                    // "Basic lang yan."
  /\bmali\s+ka\s+na\s+naman\b/i,          // "Mali ka na naman."
  /\bhindi\s+ka\s+(talaga\s+)?marunong\b/i,
  /\bcommon\s+sense\b/i,
  /\bpaano\s+ka\s+(magiging|naging)\s+it\b/i,
  /\b(this|that|it)('?s|\s+is)\s+(so\s+)?(easy|basic|trivial|obvious)\b/i,
  /\bhow\s+do\s+you\s+not\s+know\b/i,
  /\bwrong\s+again\b/i,
  /\byou('?re|\s+are)\s+(so\s+)?(stupid|dumb|slow|hopeless|clueless)\b/i,
  /\b(bobo|tanga|engot|shunga|ulol)\b/i,
  /\beveryone\s+knows\b/i,
  /\beven\s+a\s+(child|kid)\b/i,
];

/**
 * The humiliating phrases found in the text. Empty array = safe.
 * @param {string} [text]
 * @returns {string[]}
 */
export function findHumiliation(text = '') {
  return BANNED_PATTERNS.filter((re) => re.test(text)).map((re) => {
    const m = String(text).match(re);
    return m ? m[0] : re.source;
  });
}

/** @param {string} [text] */
export function isSafe(text = '') {
  return findHumiliation(text).length === 0;
}

// Drop any sentence that breaks the rule and keep the rest.
// Falls back to `fallback` if nothing is left.
/**
 * @param {string} [text]
 * @param {string} [fallback]
 * @returns {string}
 */
export function sanitize(text = '', fallback = '') {
  const sentences = String(text).split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((s) => isSafe(s));
  const out = kept.join(' ').trim();
  return out || fallback;
}
