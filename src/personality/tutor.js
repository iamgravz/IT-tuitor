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

// Chance that a reply gets a topic aside after the explanation.
const ASIDE_RATE = { professional: 0, chill: 0, friendly: 0.3, chaotic: 0.6 };
// Chance that a friendly reply uses a plain opener instead of a joke,
// so not every message is a punchline.
const PLAIN_OPENER_RATE = { friendly: 0.35, chaotic: 0 };

const STRUGGLE_STREAK = 3;      // wrong answers in a row before suggesting a review
const IMPROVE_AFTER_MISSES = 2; // a correct answer after this many misses counts as improvement
const IMPROVE_POINTS = 15;      // exam score jump (in points) that counts as improvement
const HIGH_SCORE = 85;
const LOW_SCORE = 60;
const STRONG_TOPIC = 80;
const WEAK_TOPIC = 70;
const RECENT_MEMORY = 4;        // how many recent lines per event to avoid repeating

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

export function normalizeTopic(topic) {
  if (!topic) return null;
  const key = String(topic).trim().toLowerCase();
  return TOPIC_ALIASES[key] || (TOPIC_ASIDES[key] ? key : null);
}

export function createTutor({ admin = {}, student = {}, random = Math.random } = {}) {
  let adminSettings = admin;
  let studentSettings = student;
  let settings = resolveSettings(adminSettings, studentSettings);

  const state = {
    studentMessages: [],
    wrongStreak: 0,
    missedConcepts: new Map(), // conceptId -> times missed
    recent: new Map(),         // event -> recently used lines
  };

  const roll = (rate) => rate > 0 && random() < rate;

  function variant() {
    return variantFor(settings.language, state.studentMessages);
  }

  function toneFor(event) {
    const { tone } = settings;
    if (tone === 'professional' || tone === 'chill') return tone;
    // Admin turned humor off for this kind of moment: stay warm, skip the joke.
    if (!settings.humorEvents.includes(event)) return 'chill';
    return tone;
  }

  function poolFor(event, tone, v) {
    const builtIn = LINES[event]?.[tone]?.[v] || LINES[event]?.[tone]?.en || [];
    if (tone !== 'friendly' && tone !== 'chaotic') return builtIn;
    const custom = (settings.customLines?.[event]?.[v] || []).filter((l) => typeof l === 'string' && l.trim() && isSafe(l));
    if (custom.length && settings.customLinesReplace) return custom;
    return [...builtIn, ...custom];
  }

  function choose(event, pool) {
    if (pool.length === 0) return '';
    const used = state.recent.get(event) || [];
    const fresh = pool.filter((l) => !used.includes(l));
    const options = fresh.length ? fresh : pool;
    const line = options[Math.floor(random() * options.length) % options.length];
    state.recent.set(event, [...used, line].slice(-RECENT_MEMORY));
    return line;
  }

  function line(event, v = variant()) {
    let tone = toneFor(event);
    if (roll(PLAIN_OPENER_RATE[tone] || 0)) tone = 'chill';
    return { tone, text: choose(event, poolFor(event, tone, v)) };
  }

  // questionAside: a joke written for this exact question ('...' or { en, fil }).
  // It is preferred over the generic topic jokes because it fits the context.
  function aside(topic, outcome, v, questionAside) {
    const tone = toneFor(outcome === 'correct' ? 'correct' : 'wrong');
    if (!roll(ASIDE_RATE[tone] || 0)) return '';
    if (questionAside) {
      const text = typeof questionAside === 'string' ? questionAside : (questionAside[v] || questionAside.en || questionAside.fil);
      if (text && isSafe(text)) return text;
    }
    const key = normalizeTopic(topic);
    if (!key) return '';
    const pool = TOPIC_ASIDES[key]?.[outcome]?.[v] || TOPIC_ASIDES[key]?.[outcome]?.en || [];
    return choose(`aside:${key}:${outcome}`, pool);
  }

  // --- public API -------------------------------------------------------

  // Feed what the student types (chat, free-text answers) so 'auto' language can match it.
  function observeStudentMessage(text) {
    if (text) state.studentMessages = [...state.studentMessages, String(text)].slice(-10);
  }

  function updateSettings({ admin: a, student: s } = {}) {
    if (a) adminSettings = { ...adminSettings, ...a };
    if (s) studentSettings = { ...studentSettings, ...s };
    settings = resolveSettings(adminSettings, studentSettings);
    return settings;
  }

  // React to one answer.
  // explanation: the actual lesson text (always shown when the answer is wrong).
  // conceptId: identifies the concept, so a repeated mistake is recognised even on another question.
  // aside: optional joke written for this question (string or { en, fil }).
  function onAnswer({ correct, topic = null, conceptId = null, explanation = '', studentText = '', aside: questionAside = null } = {}) {
    observeStudentMessage(studentText);
    const v = variant();
    let event;
    let explainDifferently = false;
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
        const label = topic || 'Topic';
        actions = [ui.review(label), ui.easier, ui.ask];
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

  // Summarise a finished quiz or exam.
  // topics: [{ topic: 'Branching', correct: 4, total: 5 }]
  // previousPercent: the student's last score on the same quiz, if any.
  function onExamComplete({ score, total, topics = [], previousPercent = null } = {}) {
    const v = variant();
    const ui = UI[v];
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;

    const pct = (t) => (t.total > 0 ? (t.correct / t.total) * 100 : 0);
    const strong = topics.filter((t) => pct(t) >= STRONG_TOPIC).map((t) => t.topic);
    const weak = topics
      .filter((t) => pct(t) < WEAK_TOPIC)
      .sort((a, b) => pct(a) - pct(b))
      .map((t) => t.topic);

    let event = null;
    if (percent === 100) event = 'perfect';
    else if (percent >= HIGH_SCORE) event = 'highScore';
    else if (percent < LOW_SCORE) event = 'lowScore';

    const improvedBy = previousPercent == null ? 0 : percent - previousPercent;
    const improved = improvedBy >= IMPROVE_POINTS;

    const completion = line('examComplete', v).text;
    const reaction = event ? line(event, v).text : '';
    let improvement = '';
    if (improved) {
      const tone = toneFor('improved');
      improvement = tone === 'friendly' || tone === 'chaotic'
        ? `${ui.jump(previousPercent, percent)} ${line('improved', v).text}`
        : line('improved', v).text;
    }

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

  // A loading message while the tutor (or the LLM) is working.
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
