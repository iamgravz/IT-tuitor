// The tutor personality engine.
//
// It decides *how* the tutor reacts; the lesson content (the explanation) comes from
// the question bank or the LLM. Target mix per reply: ~70% explanation, ~20% encouragement,
// ~10% humor. So humor lives in a short opener and an occasional one-line aside, never in
// the explanation itself.

import { LINES, TOPIC_ASIDES, TOPIC_ALIASES } from './lines.js';
import { resolveSettings } from './config.js';
import { variantFor } from './language.js';
import { isSafe } from './guard.js';

/** @typedef {import('./types.js').Tone} Tone */
/** @typedef {import('./types.js').Variant} Variant */
/** @typedef {import('./types.js').TutorEvent} TutorEvent */
/** @typedef {import('./types.js').TopicKey} TopicKey */
/** @typedef {import('./types.js').AdminSettings} AdminSettings */
/** @typedef {import('./types.js').StudentSettings} StudentSettings */
/** @typedef {import('./types.js').Settings} Settings */
/** @typedef {import('./types.js').QuestionAside} QuestionAside */
/** @typedef {import('./types.js').AnswerInput} AnswerInput */
/** @typedef {import('./types.js').AnswerReaction} AnswerReaction */
/** @typedef {import('./types.js').ExamInput} ExamInput */
/** @typedef {import('./types.js').ExamSummary} ExamSummary */
/** @typedef {import('./types.js').TopicResult} TopicResult */

/** Chance that a reply gets a topic aside after the explanation. @type {Record<Tone, number>} */
const ASIDE_RATE = { professional: 0, chill: 0, friendly: 0.3, chaotic: 0.6 };
/** Chance that a reply uses a plain opener instead of a joke, so not every message is a punchline. @type {Record<Tone, number>} */
const PLAIN_OPENER_RATE = { professional: 0, chill: 0, friendly: 0.35, chaotic: 0 };

const STRUGGLE_STREAK = 3;      // wrong answers in a row before suggesting a review
const IMPROVE_AFTER_MISSES = 2; // a correct answer after this many misses counts as improvement
const IMPROVE_POINTS = 15;      // exam score jump (in points) that counts as improvement
const HIGH_SCORE = 85;
const LOW_SCORE = 60;
const STRONG_TOPIC = 80;
const WEAK_TOPIC = 70;
const RECENT_MEMORY = 4;        // how many recent lines per event to avoid repeating

/**
 * @typedef {object} UiText
 * @property {string} score
 * @property {string} strong
 * @property {string} weak
 * @property {string} plan
 * @property {string} good
 * @property {(topic: string) => string} review
 * @property {string} easier
 * @property {string} practice
 * @property {string} ask
 * @property {string} retry
 * @property {(from: number, to: number) => string} jump
 */

/** @type {Record<Variant, UiText>} */
const UI = {
  en: {
    score: 'Score',
    strong: 'Strong areas',
    weak: 'Needs review',
    plan: "Let's patch",
    good: 'Good news: now we know exactly what to study.',
    review: (t) => `Review ${t}`,
    easier: 'Try Easier Quiz',
    practice: 'Try Practice Quiz',
    ask: 'Ask AI Tutor',
    retry: 'Retry Exam',
    jump: (a, b) => `From ${a}% to ${b}%!`,
  },
  fil: {
    score: 'Score',
    strong: 'Strong areas',
    weak: 'Needs review',
    plan: "Let's patch",
    good: 'Good news: alam na natin kung saan tayo mahina.',
    review: (t) => `Review ${t}`,
    easier: 'Try Easier Quiz',
    practice: 'Try Practice Quiz',
    ask: 'Ask AI Tutor',
    retry: 'Retry Exam',
    jump: (a, b) => `UY! From ${a}% to ${b}%? Character development! 😂🔥`,
  },
};

/**
 * The topic-joke key for a topic name ('GitHub' -> 'git'), or null if there are no jokes for it.
 * @param {string | null | undefined} topic
 * @returns {TopicKey | null}
 */
export function normalizeTopic(topic) {
  if (!topic) return null;
  const key = String(topic).trim().toLowerCase();
  if (Object.hasOwn(TOPIC_ALIASES, key)) return TOPIC_ALIASES[key];
  return Object.hasOwn(TOPIC_ASIDES, key) ? /** @type {TopicKey} */ (key) : null;
}

/**
 * @param {object} [options]
 * @param {AdminSettings} [options.admin]
 * @param {StudentSettings} [options.student]
 * @param {() => number} [options.random]  replaceable for tests; returns [0, 1)
 */
export function createTutor({ admin = {}, student = {}, random = Math.random } = {}) {
  let adminSettings = admin;
  let studentSettings = student;
  let settings = resolveSettings(adminSettings, studentSettings);

  const state = {
    /** @type {string[]} */
    studentMessages: [],
    wrongStreak: 0,
    /** conceptId -> times missed @type {Map<string, number>} */
    missedConcepts: new Map(),
    /** pool key -> recently used lines @type {Map<string, string[]>} */
    recent: new Map(),
  };

  /** @param {number} rate */
  const roll = (rate) => rate > 0 && random() < rate;

  /** @returns {Variant} */
  function variant() {
    return variantFor(settings.language, state.studentMessages);
  }

  /**
   * @param {TutorEvent} event
   * @returns {Tone}
   */
  function toneFor(event) {
    const { tone } = settings;
    if (tone === 'professional' || tone === 'chill') return tone;
    // Admin turned humor off for this kind of moment: stay warm, skip the joke.
    if (!settings.humorEvents.includes(event)) return 'chill';
    return tone;
  }

  /**
   * @param {TutorEvent} event
   * @param {Tone} tone
   * @param {Variant} v
   * @returns {string[]}
   */
  function poolFor(event, tone, v) {
    const builtIn = LINES[event][tone][v];
    if (tone !== 'friendly' && tone !== 'chaotic') return builtIn;
    const custom = (settings.customLines[event]?.[v] || []).filter((l) => typeof l === 'string' && l.trim() !== '' && isSafe(l));
    if (custom.length && settings.customLinesReplace) return custom;
    return [...builtIn, ...custom];
  }

  /**
   * A line from the pool, avoiding the ones used most recently under the same key.
   * @param {string} key
   * @param {string[]} pool
   * @returns {string}
   */
  function choose(key, pool) {
    if (pool.length === 0) return '';
    const used = state.recent.get(key) || [];
    const fresh = pool.filter((l) => !used.includes(l));
    const options = fresh.length ? fresh : pool;
    const line = options[Math.floor(random() * options.length) % options.length];
    state.recent.set(key, [...used, line].slice(-RECENT_MEMORY));
    return line;
  }

  /**
   * @param {TutorEvent} event
   * @param {Variant} [v]
   * @returns {{ tone: Tone, text: string }}
   */
  function line(event, v = variant()) {
    let tone = toneFor(event);
    if (roll(PLAIN_OPENER_RATE[tone])) tone = 'chill';
    return { tone, text: choose(event, poolFor(event, tone, v)) };
  }

  /**
   * An optional one-liner after the explanation. A joke written for the question is preferred
   * over the generic topic jokes because it fits the context.
   * @param {string | null} topic
   * @param {'correct' | 'wrong'} outcome
   * @param {Variant} v
   * @param {QuestionAside | null} questionAside
   * @returns {string}
   */
  function aside(topic, outcome, v, questionAside) {
    const tone = toneFor(outcome);
    if (!roll(ASIDE_RATE[tone])) return '';
    if (questionAside) {
      const text = typeof questionAside === 'string' ? questionAside : (questionAside[v] || questionAside.en || questionAside.fil);
      if (text && isSafe(text)) return text;
    }
    const key = normalizeTopic(topic);
    if (!key) return '';
    return choose(`aside:${key}:${outcome}`, TOPIC_ASIDES[key][outcome][v]);
  }

  // --- public API -------------------------------------------------------

  /**
   * Feed what the student types (chat, free-text answers) so 'auto' language can match it.
   * @param {string | null | undefined} text
   */
  function observeStudentMessage(text) {
    if (text) state.studentMessages = [...state.studentMessages, String(text)].slice(-10);
  }

  /**
   * @param {{ admin?: AdminSettings, student?: StudentSettings }} [changes]
   * @returns {Settings}
   */
  function updateSettings({ admin: a, student: s } = {}) {
    if (a) adminSettings = { ...adminSettings, ...a };
    if (s) studentSettings = { ...studentSettings, ...s };
    settings = resolveSettings(adminSettings, studentSettings);
    return settings;
  }

  /**
   * React to one answer.
   * @param {AnswerInput} input
   * @returns {AnswerReaction}
   */
  function onAnswer({ correct, topic = null, conceptId = null, explanation = '', studentText = '', aside: questionAside = null }) {
    observeStudentMessage(studentText);
    const v = variant();
    /** @type {TutorEvent} */
    let event;
    let explainDifferently = false;
    /** @type {string[]} */
    let actions = [];

    if (correct) {
      event = state.wrongStreak >= IMPROVE_AFTER_MISSES ? 'improved' : 'correct';
      state.wrongStreak = 0;
    } else {
      state.wrongStreak += 1;
      const times = conceptId ? (state.missedConcepts.get(conceptId) || 0) : 0;
      if (conceptId) state.missedConcepts.set(conceptId, times + 1);

      if (times >= 1) {
        event = 'repeatMistake';
        explainDifferently = true;
      } else if (state.wrongStreak >= STRUGGLE_STREAK) {
        event = 'struggling';
      } else {
        event = 'wrong';
      }
      if (state.wrongStreak >= STRUGGLE_STREAK) {
        const ui = UI[v];
        actions = [ui.review(topic || 'Topic'), ui.easier, ui.ask];
      }
    }

    const opener = line(event, v);
    const extra = aside(topic, correct ? 'correct' : 'wrong', v, correct ? null : questionAside);
    const parts = [opener.text, explanation, extra].filter(Boolean);

    return {
      event,
      tone: opener.tone,
      variant: v,
      opener: opener.text,
      explanation,
      aside: extra,
      explainDifferently,
      actions,
      text: parts.join('\n\n'),
    };
  }

  /**
   * Summarise a finished quiz or exam.
   * @param {ExamInput} input
   * @returns {ExamSummary}
   */
  function onExamComplete({ score, total, topics = [], previousPercent = null }) {
    const v = variant();
    const ui = UI[v];
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;

    /** @param {TopicResult} t */
    const pct = (t) => (t.total > 0 ? (t.correct / t.total) * 100 : 0);
    const strong = topics.filter((t) => pct(t) >= STRONG_TOPIC).map((t) => t.topic);
    const weak = topics
      .filter((t) => pct(t) < WEAK_TOPIC)
      .sort((a, b) => pct(a) - pct(b))
      .map((t) => t.topic);

    /** @type {TutorEvent | null} */
    let event = null;
    if (percent === 100) event = 'perfect';
    else if (percent >= HIGH_SCORE) event = 'highScore';
    else if (percent < LOW_SCORE) event = 'lowScore';

    const improvedBy = previousPercent == null ? 0 : percent - previousPercent;
    const improved = improvedBy >= IMPROVE_POINTS;

    const completion = line('examComplete', v).text;
    const reaction = event ? line(event, v).text : '';
    let improvement = '';
    if (improved && previousPercent != null) {
      const tone = toneFor('improved');
      improvement = tone === 'friendly' || tone === 'chaotic'
        ? `${ui.jump(previousPercent, percent)} ${line('improved', v).text}`
        : line('improved', v).text;
    }

    /** @type {string[]} */
    const actions = [];
    if (event === 'lowScore') {
      weak.slice(0, 3).forEach((t) => actions.push(ui.review(t)));
      actions.push(ui.practice, ui.easier, ui.retry);
    } else if (weak.length) {
      weak.slice(0, 2).forEach((t) => actions.push(ui.review(t)));
      actions.push(ui.ask);
    }

    // Results are shown plainly after the joke: the numbers stay professional.
    const lines = [completion, ''];
    if (improvement) lines.push(improvement, '');
    if (reaction) lines.push(reaction, '');
    lines.push(`${ui.score}: ${percent}% (${score}/${total})`);
    if (event === 'lowScore' && weak.length) {
      lines.push('', ui.good, '', `${ui.plan}:`);
      weak.slice(0, 3).forEach((t, i) => lines.push(`${i + 1}. ${t}`));
    } else {
      if (strong.length) lines.push('', `${ui.strong}:`, ...strong.map((t) => `✓ ${t}`));
      if (weak.length) lines.push('', `${ui.weak}:`, ...weak.map((t) => `⚠ ${t}`));
    }

    return {
      event,
      variant: v,
      percent,
      improved,
      improvedBy,
      completion,
      reaction,
      improvement,
      strong,
      weak,
      actions,
      text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    };
  }

  /**
   * A loading message while the tutor (or the LLM) is working.
   * @returns {string}
   */
  function thinking() {
    return line('thinking').text;
  }

  return {
    get settings() { return settings; },
    get variant() { return variant(); },
    updateSettings,
    observeStudentMessage,
    onAnswer,
    onExamComplete,
    thinking,
  };
}

/** @typedef {ReturnType<typeof createTutor>} Tutor */
