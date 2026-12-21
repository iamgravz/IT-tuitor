// The demo page: a Git quiz with the tutor's reactions, student settings and admin controls.
// Loaded as a module from index.html; no inline script, so the page runs under a strict Content Security Policy.

import { createTutor, TONES, TONE_LABELS, EVENTS, findHumiliation } from '../src/personality/index.js';
import { QUESTIONS, CONCEPT_LABELS } from './questions.js';

/** @typedef {import('../src/personality/types.js').AdminSettings} AdminSettings */
/** @typedef {import('../src/personality/types.js').StudentSettings} StudentSettings */
/** @typedef {import('../src/personality/types.js').Language} Language */
/** @typedef {import('../src/personality/types.js').TopicResult} TopicResult */

/** @type {Required<AdminSettings>} */
const admin = {
  humorEnabled: true,
  defaultTone: 'friendly',
  language: 'auto',
  allowedTones: [...TONES],
  humorEvents: [...EVENTS],
  customLines: {},
  customLinesReplace: false,
};
/** @type {StudentSettings} */
const student = { tone: null, language: null };
const tutor = createTutor({ admin, student });

let index = 0;
let score = 0;
/** @type {Map<string, TopicResult>} */
const topicScore = new Map();
/** @type {number | null} */
let previousPercent = null;

/**
 * An element that the page is known to have. A missing one is a bug in index.html, so it throws.
 * @template {HTMLElement} T
 * @param {string} id
 * @param {new () => T} type
 * @returns {T}
 */
function el(id, type) {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`#${id} is missing from the page.`);
  return found;
}

const ui = {
  progress: el('progress', HTMLElement),
  question: el('question', HTMLElement),
  options: el('options', HTMLElement),
  feedback: el('feedback', HTMLElement),
  next: el('next', HTMLButtonElement),
  chat: el('chat', HTMLFormElement),
  chatInput: el('chatInput', HTMLInputElement),
  chatMeta: el('chatMeta', HTMLElement),
  toneSeg: el('toneSeg', HTMLElement),
  lang: el('lang', HTMLSelectElement),
  humorOn: el('humorOn', HTMLInputElement),
  adminLang: el('adminLang', HTMLSelectElement),
  allowed: el('allowed', HTMLFieldSetElement),
  events: el('events', HTMLFieldSetElement),
  custom: el('custom', HTMLTextAreaElement),
  customNote: el('customNote', HTMLElement),
};

/** @param {string} s */
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
/** Escapes, then shows `code` spans. @param {string} s */
const fmt = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

/* ---------- Quiz ---------- */

function render() {
  ui.feedback.innerHTML = '';
  ui.next.hidden = true;
  if (index >= QUESTIONS.length) {
    finish();
    return;
  }
  const item = QUESTIONS[index];
  ui.progress.textContent = `Question ${index + 1} of ${QUESTIONS.length} · ${item.topic}`;
  ui.question.textContent = item.q;
  ui.options.innerHTML = '';
  item.options.forEach((label, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.option = String(k);
    b.innerHTML = label.startsWith('git') ? `<code>${esc(label)}</code>` : esc(label);
    b.addEventListener('click', () => answer(k, b));
    ui.options.appendChild(b);
  });
}

/**
 * The tutor's reply, the event behind it, and any next-step buttons.
 * @param {{ text: string, event: string | null, tone?: string, variant: string, explainDifferently?: boolean, actions: string[] }} result
 */
function bubble(result) {
  const meta = [`event: ${result.event ?? 'none'}`, `tone: ${result.tone ?? tutor.settings.tone}`, `language: ${result.variant}`];
  if (result.explainDifferently) meta.push('explaining it differently');
  const actions = result.actions.length
    ? `<div class="actions">${result.actions.map((a) => `<button type="button" data-action="${esc(a)}">${esc(a)}</button>`).join('')}</div>`
    : '';
  return `<div class="bubble" data-event="${esc(result.event ?? '')}">${fmt(result.text)}</div>
    <div class="meta">${esc(meta.join(' · '))}</div>${actions}<div class="note" id="actionNote"></div>`;
}

/**
 * @param {number} k
 * @param {HTMLButtonElement} button
 */
function answer(k, button) {
  const item = QUESTIONS[index];
  const correct = k === item.answer;
  [...ui.options.querySelectorAll('button')].forEach((b, i) => {
    b.disabled = true;
    if (i === item.answer) b.classList.add('right');
  });
  if (!correct) button.classList.add('wrong');

  const t = topicScore.get(item.concept) || { topic: CONCEPT_LABELS[item.concept] || item.concept, correct: 0, total: 0 };
  t.total += 1;
  if (correct) {
    t.correct += 1;
    score += 1;
  }
  topicScore.set(item.concept, t);

  const r = tutor.onAnswer({
    correct,
    topic: item.topic,
    conceptId: item.concept,
    explanation: correct ? '' : item.explain.wrong,
    aside: item.aside,
  });
  // A repeated mistake gets the alternative explanation, if the question has one.
  if (r.explainDifferently && item.explain.again) {
    r.text = [r.opener, item.explain.again, r.aside].filter(Boolean).join('\n\n');
  }
  ui.feedback.innerHTML = bubble(r);
  ui.next.hidden = false;
  ui.next.textContent = index === QUESTIONS.length - 1 ? 'See results' : 'Next';
  ui.next.focus();
}

function finish() {
  ui.progress.textContent = 'Results';
  ui.question.textContent = 'Quiz complete';
  ui.options.innerHTML = '';
  const r = tutor.onExamComplete({ score, total: QUESTIONS.length, topics: [...topicScore.values()], previousPercent });
  ui.feedback.innerHTML = bubble(r);
  previousPercent = r.percent;
  ui.next.hidden = false;
  ui.next.textContent = 'Retake quiz';
}

function restart() {
  index = 0;
  score = 0;
  topicScore.clear();
  render();
  ui.options.querySelector('button')?.focus();
}

ui.next.addEventListener('click', () => {
  if (index >= QUESTIONS.length) {
    restart();
    return;
  }
  index += 1;
  render();
  ui.options.querySelector('button')?.focus();
});

// The next-step buttons. In the full app they open lessons; here retakes restart the quiz.
ui.feedback.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target.closest('button[data-action]') : null;
  if (!(target instanceof HTMLButtonElement)) return;
  const action = target.dataset.action || '';
  if (/Retry|Practice|Easier/.test(action)) {
    restart();
    return;
  }
  const note = document.getElementById('actionNote');
  if (note) note.textContent = `"${action}" opens that lesson in the full app.`;
});

/* ---------- Settings ---------- */

function apply() {
  tutor.updateSettings({ admin, student });
  renderTone();
}

function renderTone() {
  ui.toneSeg.innerHTML = '';
  for (const tone of TONES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.tone = tone;
    b.textContent = TONE_LABELS[tone];
    b.setAttribute('aria-pressed', String(tutor.settings.tone === tone));
    b.disabled = !tutor.settings.allowedTones.includes(tone) || (!admin.humorEnabled && (tone === 'friendly' || tone === 'chaotic'));
    b.addEventListener('click', () => {
      student.tone = tone;
      apply();
    });
    ui.toneSeg.appendChild(b);
  }
}

/** @param {string} value @returns {Language} */
const asLanguage = (value) => (value === 'en' || value === 'tl' || value === 'taglish' ? value : 'auto');

ui.lang.addEventListener('change', () => {
  student.language = ui.lang.value ? asLanguage(ui.lang.value) : null;
  apply();
});
ui.humorOn.addEventListener('change', () => {
  admin.humorEnabled = ui.humorOn.checked;
  apply();
});
ui.adminLang.addEventListener('change', () => {
  admin.language = asLanguage(ui.adminLang.value);
  apply();
});

for (const tone of TONES) {
  const label = document.createElement('label');
  label.className = 'check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = true;
  box.name = 'allowedTone';
  box.value = tone;
  box.disabled = tone === 'professional';
  box.addEventListener('change', () => {
    admin.allowedTones = box.checked ? [...new Set([...admin.allowedTones, tone])] : admin.allowedTones.filter((t) => t !== tone);
    apply();
  });
  label.append(box, ` ${TONE_LABELS[tone]}${tone === 'professional' ? ' (always on)' : ''}`);
  ui.allowed.appendChild(label);
}

for (const ev of EVENTS) {
  const label = document.createElement('label');
  label.className = 'check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = true;
  box.name = 'humorEvent';
  box.value = ev;
  box.addEventListener('change', () => {
    admin.humorEvents = box.checked ? [...new Set([...admin.humorEvents, ev])] : admin.humorEvents.filter((x) => x !== ev);
    apply();
  });
  label.append(box, ` ${ev}`);
  ui.events.appendChild(label);
}

ui.custom.addEventListener('input', () => {
  const lines = ui.custom.value.split('\n').map((s) => s.trim()).filter(Boolean);
  const blocked = lines.filter((s) => findHumiliation(s).length > 0);
  admin.customLines = { correct: { en: lines, fil: lines } };
  ui.customNote.textContent = blocked.length
    ? `Blocked (humiliating): ${blocked.join(' | ')}`
    : (lines.length ? `${lines.length} custom line(s) added to the pool.` : '');
  apply();
});

/* ---------- Chat ---------- */

ui.chat.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = ui.chatInput.value.trim();
  if (!text) return;
  tutor.observeStudentMessage(text);
  ui.chatInput.value = '';
  ui.chatMeta.textContent = `Detected language: ${tutor.variant === 'en' ? 'English' : 'Tagalog/Taglish'} · tutor says: ${tutor.thinking()}`;
});

renderTone();
render();
