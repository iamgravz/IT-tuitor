import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTutor, buildSystemPrompt, resolveSettings, detectVariant,
  findHumiliation, isSafe, sanitize, LINES, TOPIC_ASIDES, TONES, EVENTS,
} from '../../src/personality/index.js';

/** Deterministic "random": cycles through the given values. @param {number[]} values */
const seq = (...values) => { let i = 0; return () => values[i++ % values.length]; };
/** @param {number} v */
const always = (v) => () => v;

function allLines() {
  const out = [];
  for (const tones of Object.values(LINES)) for (const langs of Object.values(tones)) for (const arr of Object.values(langs)) out.push(...arr);
  for (const topic of Object.values(TOPIC_ASIDES)) for (const outcome of Object.values(topic)) for (const arr of Object.values(outcome)) out.push(...arr);
  return out;
}

test('every event has lines for every tone and both variants', () => {
  for (const event of EVENTS) {
    for (const tone of TONES) {
      for (const v of /** @type {const} */ (['en', 'fil'])) {
        assert.ok(LINES[event]?.[tone]?.[v]?.length > 0, `${event}.${tone}.${v} is empty`);
      }
    }
  }
});

test('no built-in line humiliates the student', () => {
  for (const line of allLines()) assert.deepEqual(findHumiliation(line), [], line);
});

test('guard catches the banned phrases from the spec', () => {
  for (const bad of [
    'Ang dali lang niyan.', 'Bakit hindi mo alam?', 'Basic lang yan.', 'Mali ka na naman.',
    'Hindi ka talaga marunong.', 'Common sense yan.', 'Paano ka magiging IT?', "It's so easy.",
  ]) assert.equal(isSafe(bad), false, bad);
  assert.equal(isSafe('Close! Medyo naligaw lang ang logic.'), true);
});

test('sanitize drops only the bad sentence', () => {
  assert.equal(sanitize('Basic lang yan. `git add` stages the file.'), '`git add` stages the file.');
  assert.equal(sanitize('Mali ka na naman.', 'Try ulit tayo.'), 'Try ulit tayo.');
});

test('language detection', () => {
  assert.equal(detectVariant(['What does git add do?']), 'en');
  // English words that look like Tagalog ones ("at", "may") do not count
  assert.equal(detectVariant(["I don't understand the staging area at all"]), 'en');
  assert.equal(detectVariant(['May I ask what a merge conflict is?']), 'en');
  assert.equal(detectVariant(['Hindi ko gets yung staging area, ano ba yun?']), 'fil');
  assert.equal(detectVariant(['git add']), 'fil');            // too short: fallback
  assert.equal(detectVariant(['git add'], 'en'), 'en');
});

test('settings: defaults, limits and humor switch', () => {
  assert.deepEqual(
    { tone: resolveSettings().tone, language: resolveSettings().language },
    { tone: 'friendly', language: 'auto' },
  );
  // Student picks a tone the admin did not allow -> admin default
  assert.equal(resolveSettings({ allowedTones: ['professional', 'friendly'] }, { tone: 'chaotic' }).tone, 'friendly');
  // Professional is always allowed
  assert.equal(resolveSettings({ allowedTones: ['friendly'] }, { tone: 'professional' }).tone, 'professional');
  // Humor off -> chill
  assert.equal(resolveSettings({ humorEnabled: false }, { tone: 'chaotic' }).tone, 'chill');
});

test('correct and wrong answers pick from the right pool', () => {
  const tutor = createTutor({ student: { tone: 'friendly', language: 'taglish' }, random: always(0.99) });
  const ok = tutor.onAnswer({ correct: true, topic: 'git' });
  assert.equal(ok.event, 'correct');
  assert.ok(LINES.correct.friendly.fil.includes(ok.opener));

  const bad = tutor.onAnswer({ correct: false, topic: 'git', explanation: '`git add` stages changes.' });
  assert.equal(bad.event, 'wrong');
  assert.ok(bad.text.includes('`git add` stages changes.'), 'explanation is always shown');
});

test('professional mode has no humor and no asides', () => {
  const tutor = createTutor({ student: { tone: 'professional', language: 'en' }, random: always(0) });
  const r = tutor.onAnswer({ correct: false, topic: 'git', explanation: 'x' });
  assert.ok(LINES.wrong.professional.en.includes(r.opener));
  assert.equal(r.aside, '');
});

test('repeated mistake on the same concept asks for a different explanation', () => {
  const tutor = createTutor({ student: { language: 'en' }, random: always(0.99) });
  tutor.onAnswer({ correct: false, conceptId: 'git-staging' });
  tutor.onAnswer({ correct: true });
  const r = tutor.onAnswer({ correct: false, conceptId: 'git-staging' });
  assert.equal(r.event, 'repeatMistake');
  assert.equal(r.explainDifferently, true);
});

test('three wrong in a row suggests review, easier quiz and AI tutor', () => {
  const tutor = createTutor({ student: { language: 'en' }, random: always(0.99) });
  tutor.onAnswer({ correct: false, topic: 'Git Branching' });
  tutor.onAnswer({ correct: false, topic: 'Git Branching' });
  const r = tutor.onAnswer({ correct: false, topic: 'Git Branching' });
  assert.equal(r.event, 'struggling');
  assert.deepEqual(r.actions, ['Review Git Branching', 'Try Easier Quiz', 'Ask AI Tutor']);

  const back = tutor.onAnswer({ correct: true });
  assert.equal(back.event, 'improved');
});

test('lines do not repeat back to back', () => {
  const tutor = createTutor({ student: { tone: 'friendly', language: 'taglish' }, random: seq(0.99, 0.1, 0.99, 0.1) });
  const seen = [];
  for (let i = 0; i < 4; i++) seen.push(tutor.onAnswer({ correct: true }).opener);
  assert.equal(new Set(seen).size, seen.length);
});

test('admin custom lines are used, and unsafe ones are ignored', () => {
  const tutor = createTutor({
    admin: {
      customLines: { correct: { en: ['Custom win! 🎉', 'Basic lang yan.'] } },
      customLinesReplace: true,
    },
    student: { tone: 'friendly', language: 'en' },
    random: always(0.99),
  });
  for (let i = 0; i < 3; i++) assert.equal(tutor.onAnswer({ correct: true }).opener, 'Custom win! 🎉');
});

test('admin can turn humor off for one event', () => {
  const tutor = createTutor({
    admin: { humorEvents: EVENTS.filter((e) => e !== 'wrong') },
    student: { tone: 'chaotic', language: 'en' },
    random: always(0.99),
  });
  const r = tutor.onAnswer({ correct: false });
  assert.ok(LINES.wrong.chill.en.includes(r.opener));
});

test('exam summary: low score lists weak topics and next steps', () => {
  const tutor = createTutor({ student: { language: 'taglish' }, random: always(0.99) });
  const r = tutor.onExamComplete({
    score: 7, total: 12,
    topics: [
      { topic: 'Merge conflicts', correct: 1, total: 4 },
      { topic: 'Rebase', correct: 2, total: 4 },
      { topic: 'Git basics', correct: 4, total: 4 },
    ],
  });
  assert.equal(r.event, 'lowScore');
  assert.equal(r.percent, 58);
  assert.deepEqual(r.weak, ['Merge conflicts', 'Rebase']);
  assert.deepEqual(r.actions.slice(0, 2), ['Review Merge conflicts', 'Review Rebase']);
  assert.match(r.text, /Score: 58% \(7\/12\)/);
  assert.match(r.text, /1\. Merge conflicts/);
});

test('exam summary: perfect score and improvement', () => {
  const tutor = createTutor({ student: { language: 'en' }, random: always(0.99) });
  const r = tutor.onExamComplete({ score: 10, total: 10, previousPercent: 50 });
  assert.equal(r.event, 'perfect');
  assert.equal(r.improved, true);
  assert.match(r.text, /From 50% to 100%/);
});

test('system prompt reflects tone, language and context', () => {
  const p = buildSystemPrompt({
    student: { tone: 'chaotic', language: 'auto' },
    studentHistory: ['Hindi ko gets yung rebase, paano ba yun?'],
    context: { topic: 'Git', isCorrect: false, repeatMistake: true },
  });
  assert.match(p, /Chaotic IT/);
  assert.match(p, /Taglish/);
  assert.match(p, /staging area/);
  assert.match(p, /Bakit hindi mo alam/);
  assert.match(p, /explain it differently/);

  const pro = buildSystemPrompt({ student: { tone: 'professional', language: 'en' } });
  assert.match(pro, /No jokes/);
  assert.doesNotMatch(pro, /Situations:/);
});

test('a question-specific aside is preferred over generic topic jokes', () => {
  const tutor = createTutor({ student: { tone: 'chaotic', language: 'taglish' }, random: always(0) });
  const r = tutor.onAnswer({
    correct: false, topic: 'git', explanation: 'x',
    aside: { en: 'EN joke', fil: 'Nag-push ka agad. 😂' },
  });
  assert.equal(r.aside, 'Nag-push ka agad. 😂');
  const unsafe = tutor.onAnswer({ correct: false, topic: 'git', aside: 'Basic lang yan.' });
  assert.notEqual(unsafe.aside, 'Basic lang yan.');
});
