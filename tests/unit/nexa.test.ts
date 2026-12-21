import { describe, expect, it } from 'vitest';
import { line, reactToAnswer, summarizeResult } from '@/lib/ai/nexa/engine';
import { findHumiliation, isSafe, sanitize } from '@/lib/ai/nexa/guard';
import { variantFor } from '@/lib/ai/nexa/language';
import { LINES, TOPIC_ASIDES } from '@/lib/ai/nexa/lines';
import { TONES, type TutorEvent, type Variant } from '@/lib/ai/nexa/types';

const EVENTS = Object.keys(LINES) as TutorEvent[];
const VARIANTS: Variant[] = ['en', 'fil'];
/** A fixed "random" so the tests choose which branch runs. */
const always = (n: number) => () => n;

describe('line bank', () => {
  it('has lines for every event, tone and language', () => {
    for (const event of EVENTS) for (const tone of TONES) for (const variant of VARIANTS) {
      expect(LINES[event][tone][variant].length, `${event}/${tone}/${variant}`).toBeGreaterThan(0);
    }
  });

  it('never humiliates the student, in lines or topic jokes', () => {
    const all = [
      ...EVENTS.flatMap((e) => TONES.flatMap((t) => VARIANTS.flatMap((v) => LINES[e][t][v]))),
      ...Object.values(TOPIC_ASIDES).flatMap((a) => VARIANTS.flatMap((v) => [...a.correct[v], ...a.wrong[v]])),
    ];
    expect(all.filter((l) => !isSafe(l))).toEqual([]);
  });
});

describe('guard', () => {
  it('catches the phrases the spec bans', () => {
    for (const phrase of ['Ang dali lang niyan.', 'Bakit hindi mo alam?', 'Basic lang yan.', 'Mali ka na naman.',
      'Hindi ka talaga marunong.', 'Common sense yan.', 'Paano ka magiging IT?']) {
      expect(findHumiliation(phrase), phrase).not.toEqual([]);
    }
  });

  it('drops only the sentence that breaks the rule', () => {
    expect(sanitize('Good try. This is so easy. Check the staging area.')).toBe('Good try. Check the staging area.');
    expect(sanitize('Basic lang yan.', 'Tara, ulitin natin.')).toBe('Tara, ulitin natin.');
  });
});

describe('reactions', () => {
  const opts = { tone: 'friendly' as const, variant: 'en' as const, random: always(0.99) };

  it('explains a topic missed before in a different way', () => {
    const r = reactToAnswer({ correct: false, topic: 'git', wrongStreak: 0, previousMissesOnTopic: 1 }, opts);
    expect(r.event).toBe('repeatMistake');
    expect(r.explainDifferently).toBe(true);
  });

  it('offers review, an easier quiz and NEXA after three misses in a row', () => {
    const r = reactToAnswer({ correct: false, wrongStreak: 2, previousMissesOnTopic: 0 }, opts);
    expect(r.event).toBe('struggling');
    expect(r.actions).toEqual(['review', 'easier', 'ask']);
  });

  it('calls a correct answer after misses an improvement', () => {
    expect(reactToAnswer({ correct: true, wrongStreak: 2, previousMissesOnTopic: 0 }, opts).event).toBe('improved');
  });

  it('keeps the explanation whole, with humor only around it', () => {
    const explanation = '`git add` moves changes into the staging area.';
    const r = reactToAnswer({ correct: false, topic: 'git', explanation, wrongStreak: 0, previousMissesOnTopic: 0 }, opts);
    expect(r.explanation).toBe(explanation);
    expect(r.text).toContain(explanation);
  });

  it('never adds jokes in Professional tone', () => {
    const r = reactToAnswer({ correct: false, topic: 'git', aside: 'A joke.', wrongStreak: 0, previousMissesOnTopic: 0 },
      { tone: 'professional', variant: 'en', random: always(0) });
    expect(r.aside).toBe('');
  });

  it('falls back to Chill where the admin turned humor off', () => {
    expect(line('wrong', { tone: 'chaotic', variant: 'en', humorEvents: ['correct'], random: always(0.99) }).tone).toBe('chill');
  });

  it('ignores an unsafe line from the database', () => {
    const pool = () => ['Basic lang yan.'];
    expect(isSafe(line('wrong', { tone: 'chill', variant: 'fil', pool, random: always(0) }).text)).toBe(true);
  });
});

describe('results', () => {
  const opts = { tone: 'friendly' as const, variant: 'en' as const, random: always(0.5) };

  it('names perfect scores and weak topics, weakest first', () => {
    const r = summarizeResult({ score: 10, total: 10, topics: [] }, opts);
    expect(r.event).toBe('perfect');
    const s = summarizeResult({ score: 5, total: 10, topics: [
      { topic: 'Rebase', correct: 1, total: 4 }, { topic: 'Merge', correct: 2, total: 4 }, { topic: 'Add', correct: 2, total: 2 },
    ] }, opts);
    expect(s.event).toBe('lowScore');
    expect(s.weak).toEqual(['Rebase', 'Merge']);
    expect(s.strong).toEqual(['Add']);
  });

  it('notices a jump of 15 points or more', () => {
    expect(summarizeResult({ score: 8, total: 10, topics: [], previousPercent: 60 }, opts).improved).toBe(true);
    expect(summarizeResult({ score: 7, total: 10, topics: [], previousPercent: 60 }, opts).improved).toBe(false);
  });
});

describe('language', () => {
  it('follows the setting, and the student in Auto', () => {
    expect(variantFor('en', ['Paano po ba ito gawin?'])).toBe('en');
    expect(variantFor('taglish')).toBe('fil');
    expect(variantFor('auto', ['Paano ko po ba gagawin ito sa git?'])).toBe('fil');
    expect(variantFor('auto', ['How do I undo my last commit in git?'])).toBe('en');
  });
});
