// Shared types, written as JSDoc so the code stays plain JavaScript.
// npm run analyse checks every file against them. This file has no runtime code.

/** @typedef {'professional' | 'chill' | 'friendly' | 'chaotic'} Tone */
/** @typedef {'auto' | 'en' | 'tl' | 'taglish'} Language */
/** A line-bank variant. 'fil' covers Tagalog and Taglish. @typedef {'en' | 'fil'} Variant */
/**
 * @typedef {'correct' | 'wrong' | 'repeatMistake' | 'struggling' | 'improved'
 *   | 'perfect' | 'highScore' | 'lowScore' | 'examComplete' | 'thinking'} TutorEvent
 */
/** @typedef {'git' | 'database' | 'networking' | 'security' | 'programming'} TopicKey */

/** @typedef {{ en: string[], fil: string[] }} LinesByVariant */
/** @typedef {Partial<Record<Variant, string[]>>} CustomLinesByVariant */

/**
 * What the institution allows. Every field is optional; DEFAULT_ADMIN fills the rest.
 * @typedef {object} AdminSettings
 * @property {boolean} [humorEnabled]        false: Friendly and Chaotic IT fall back to Chill
 * @property {Tone} [defaultTone]
 * @property {Tone[]} [allowedTones]         Professional is always added
 * @property {Language} [language]           default for students who have not picked one
 * @property {TutorEvent[]} [humorEvents]    events allowed to get jokes
 * @property {Partial<Record<TutorEvent, CustomLinesByVariant>>} [customLines]
 * @property {boolean} [customLinesReplace]  true: custom lines replace the built-in ones
 */

/**
 * What the student picked. null means "use the admin default".
 * @typedef {object} StudentSettings
 * @property {Tone | null} [tone]
 * @property {Language | null} [language]
 */

/**
 * The effective settings for one session.
 * @typedef {object} Settings
 * @property {Tone} tone
 * @property {Language} language
 * @property {TutorEvent[]} humorEvents
 * @property {Partial<Record<TutorEvent, CustomLinesByVariant>>} customLines
 * @property {boolean} customLinesReplace
 * @property {Tone[]} allowedTones
 */

/** A joke written for one question: one string for every language, or one per variant. @typedef {string | Partial<Record<Variant, string>>} QuestionAside */

/**
 * @typedef {object} AnswerInput
 * @property {boolean} correct
 * @property {string | null} [topic]         e.g. 'Git'; picks the topic jokes
 * @property {string | null} [conceptId]     recognises a repeated mistake, even on another question
 * @property {string} [explanation]          the lesson text; always shown when the answer is wrong
 * @property {string} [studentText]          what the student typed, for Auto language
 * @property {QuestionAside | null} [aside]  a joke for this question, preferred over topic jokes
 */

/**
 * @typedef {object} AnswerReaction
 * @property {TutorEvent} event
 * @property {Tone} tone              the tone actually used (a Friendly reply may use a plain opener)
 * @property {Variant} variant
 * @property {string} opener
 * @property {string} explanation
 * @property {string} aside
 * @property {boolean} explainDifferently  true: the same concept was missed before
 * @property {string[]} actions            buttons to show, e.g. Review Topic / Try Easier Quiz / Ask AI Tutor
 * @property {string} text                 opener, explanation and aside, ready to display
 */

/** @typedef {{ topic: string, correct: number, total: number }} TopicResult */

/**
 * @typedef {object} ExamInput
 * @property {number} score
 * @property {number} total
 * @property {TopicResult[]} [topics]
 * @property {number | null} [previousPercent]  the last score on the same quiz, if any
 */

/**
 * @typedef {object} ExamSummary
 * @property {TutorEvent | null} event  perfect, highScore, lowScore, or null for a middle score
 * @property {Variant} variant
 * @property {number} percent
 * @property {boolean} improved
 * @property {number} improvedBy
 * @property {string} completion
 * @property {string} reaction
 * @property {string} improvement
 * @property {string[]} strong
 * @property {string[]} weak
 * @property {string[]} actions
 * @property {string} text
 */

/**
 * Facts about the current moment, for the LLM system prompt.
 * @typedef {object} PromptContext
 * @property {string} [topic]
 * @property {string} [question]
 * @property {string} [studentAnswer]
 * @property {string} [correctAnswer]
 * @property {boolean | null} [isCorrect]
 * @property {boolean} [repeatMistake]
 * @property {number} [wrongStreak]
 * @property {string[]} [weakTopics]
 */

export {};
