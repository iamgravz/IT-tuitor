// Database schema (PostgreSQL, Drizzle ORM).
// Migrations are generated from this file: npm run db:generate. Apply them with npm run db:setup.
//
// Groups:
//   auth        user, session, account, verification   (the tables Better Auth expects)
//   people      profile, streak, xp_transaction, enrollment
//   content     learning_path, subject, module, lesson, video, book, book_section
//   assessment  question, quiz, exam, attempts and their answers
//   practice    coding_challenge, submission
//   progress    lesson_progress, book_progress, note, bookmark
//   gamification badge, user_badge
//   nexa        witty_response, tutor_conversation, tutor_message
//   admin       admin_action, app_setting

import { sql } from 'drizzle-orm';
import {
  boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, uniqueIndex,
} from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());

/* ---------- Enums ---------- */

export const roleEnum = pgEnum('role', ['STUDENT', 'ADMIN']);
export const difficultyEnum = pgEnum('difficulty', ['beginner', 'intermediate', 'advanced']);
export const humorModeEnum = pgEnum('humor_mode', ['professional', 'chill', 'friendly', 'chaotic']);
export const languagePrefEnum = pgEnum('language_pref', ['auto', 'en', 'tl', 'taglish']);
export const lineLanguageEnum = pgEnum('line_language', ['en', 'fil']);
export const lessonKindEnum = pgEnum('lesson_kind', ['reading', 'video', 'interactive']);
export const questionTypeEnum = pgEnum('question_type', [
  'multiple_choice', 'true_false', 'multiple_select', 'identification', 'code_output', 'debugging', 'sql', 'git_command', 'scenario',
]);
export const examStatusEnum = pgEnum('exam_status', ['in_progress', 'submitted', 'auto_submitted']);
export const feedbackModeEnum = pgEnum('feedback_mode', ['none', 'score_only', 'full']);
export const progressStatusEnum = pgEnum('progress_status', ['not_started', 'in_progress', 'completed']);
export const wittyContextEnum = pgEnum('witty_context', [
  'correct_answer', 'wrong_answer', 'repeat_mistake', 'struggling', 'improved', 'perfect', 'high_score', 'low_score',
  'exam_complete', 'code_pass', 'code_fail', 'thinking',
]);
export const messageRoleEnum = pgEnum('message_role', ['user', 'assistant']);

/* ---------- Auth (Better Auth) ---------- */

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  role: roleEnum('role').notNull().default('STUDENT'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('session_user_idx').on(t.userId)]);

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  // A password hash (scrypt), never the password itself. Only for email/password accounts.
  password: text('password'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('account_user_idx').on(t.userId)]);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('verification_identifier_idx').on(t.identifier)]);

/* ---------- People ---------- */

export const profile = pgTable('profile', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  displayName: text('display_name'),
  bio: text('bio'),
  program: text('program'),
  yearLevel: integer('year_level'),
  humorMode: humorModeEnum('humor_mode').notNull().default('friendly'),
  language: languagePrefEnum('language').notNull().default('auto'),
  // The lesson the student last opened, for "Continue learning".
  lastLessonId: integer('last_lesson_id').references(() => lesson.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [check('profile_year_level', sql`${t.yearLevel} is null or ${t.yearLevel} between 1 and 6`)]);

export const streak = pgTable('streak', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  current: integer('current').notNull().default(0),
  longest: integer('longest').notNull().default(0),
  lastActiveDate: date('last_active_date'),
  updatedAt: updatedAt(),
});

// Every XP change is a row; a student's XP is the sum. The unique key stops the same source paying twice.
export const xpTransaction = pgTable('xp_transaction', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  amount: integer('amount').notNull(),
  reason: text('reason').notNull(),
  sourceType: text('source_type').notNull(),
  sourceId: text('source_id').notNull(),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex('xp_source_once').on(t.userId, t.sourceType, t.sourceId),
  index('xp_user_created_idx').on(t.userId, t.createdAt),
]);

/* ---------- Content ---------- */

export const learningPath = pgTable('learning_path', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  createdAt: createdAt(),
});

export const subject = pgTable('subject', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  icon: text('icon').notNull(),         // a lucide icon name
  accent: text('accent').notNull(),     // cyan | emerald | violet | blue | amber | rose
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// The roadmap: subjects in order within a path.
export const learningPathSubject = pgTable('learning_path_subject', {
  pathId: integer('path_id').notNull().references(() => learningPath.id, { onDelete: 'cascade' }),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
}, (t) => [primaryKey({ columns: [t.pathId, t.subjectId] }), uniqueIndex('path_position_unique').on(t.pathId, t.position)]);

export const enrollment = pgTable('enrollment', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'cascade' }),
  enrolledAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.subjectId] })]);

export const courseModule = pgTable('module', {
  id: serial('id').primaryKey(),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'cascade' }),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  position: integer('position').notNull(),
  difficulty: difficultyEnum('difficulty').notNull().default('beginner'),
  estimatedMinutes: integer('estimated_minutes').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('module_subject_idx').on(t.subjectId, t.position)]);

export const video = pgTable('video', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  url: text('url').notNull(),
  durationSeconds: integer('duration_seconds').notNull(),
  // [{ at: seconds, prompt, options: string[], answer: index, explanation }]
  checkpoints: jsonb('checkpoints').$type<VideoCheckpoint[]>().notNull().default([]),
  createdAt: createdAt(),
});

export const lesson = pgTable('lesson', {
  id: serial('id').primaryKey(),
  moduleId: integer('module_id').notNull().references(() => courseModule.id, { onDelete: 'cascade' }),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  position: integer('position').notNull(),
  kind: lessonKindEnum('kind').notNull().default('reading'),
  content: text('content').notNull(),               // Markdown
  videoId: integer('video_id').references(() => video.id, { onDelete: 'set null' }),
  simulation: text('simulation'),                    // git-flow | sql-join | code-flow | http-flow
  xpReward: integer('xp_reward').notNull().default(20),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('lesson_module_idx').on(t.moduleId, t.position)]);

export const book = pgTable('book', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  description: text('description').notNull(),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'restrict' }),
  difficulty: difficultyEnum('difficulty').notNull().default('beginner'),
  estimatedMinutes: integer('estimated_minutes').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('book_subject_idx').on(t.subjectId)]);

export const bookSection = pgTable('book_section', {
  id: serial('id').primaryKey(),
  bookId: integer('book_id').notNull().references(() => book.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),                // Markdown
}, (t) => [uniqueIndex('book_section_position').on(t.bookId, t.position)]);

/* ---------- Assessment ---------- */

export const question = pgTable('question', {
  id: serial('id').primaryKey(),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'cascade' }),
  topic: text('topic').notNull(),                    // e.g. "Staging area"; groups results and mistakes
  type: questionTypeEnum('type').notNull(),
  prompt: text('prompt').notNull(),
  code: text('code'),
  options: jsonb('options').$type<string[]>(),
  // The answer is never sent to the browser while a question is being answered.
  // multiple_choice / true_false: index; multiple_select: indexes; text types: accepted strings.
  answer: jsonb('answer').$type<QuestionAnswer>().notNull(),
  explanation: text('explanation').notNull(),
  hint: text('hint'),
  difficulty: difficultyEnum('difficulty').notNull().default('beginner'),
  points: integer('points').notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('question_subject_idx').on(t.subjectId), check('question_points_positive', sql`${t.points} > 0`)]);

export const quiz = pgTable('quiz', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'cascade' }),
  moduleId: integer('module_id').references(() => courseModule.id, { onDelete: 'set null' }),
  timeLimitSeconds: integer('time_limit_seconds'),
  xpPerCorrect: integer('xp_per_correct').notNull().default(10),
  published: boolean('published').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const quizQuestion = pgTable('quiz_question', {
  quizId: integer('quiz_id').notNull().references(() => quiz.id, { onDelete: 'cascade' }),
  questionId: integer('question_id').notNull().references(() => question.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
}, (t) => [primaryKey({ columns: [t.quizId, t.questionId] })]);

export const quizAttempt = pgTable('quiz_attempt', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  quizId: integer('quiz_id').notNull().references(() => quiz.id, { onDelete: 'cascade' }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  score: integer('score').notNull().default(0),
  total: integer('total').notNull(),
}, (t) => [index('quiz_attempt_user_idx').on(t.userId, t.quizId)]);

export const quizAnswer = pgTable('quiz_answer', {
  attemptId: integer('attempt_id').notNull().references(() => quizAttempt.id, { onDelete: 'cascade' }),
  questionId: integer('question_id').notNull().references(() => question.id, { onDelete: 'cascade' }),
  response: jsonb('response').$type<AnswerResponse>().notNull(),
  correct: boolean('correct').notNull(),
  tries: integer('tries').notNull().default(1),
  answeredAt: timestamp('answered_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.attemptId, t.questionId] })]);

export const exam = pgTable('exam', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'cascade' }),
  durationMinutes: integer('duration_minutes').notNull(),
  passingPercent: integer('passing_percent').notNull().default(75),
  maxAttempts: integer('max_attempts').notNull().default(2),
  allowHints: boolean('allow_hints').notNull().default(false),
  feedbackMode: feedbackModeEnum('feedback_mode').notNull().default('full'),
  published: boolean('published').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  check('exam_duration_positive', sql`${t.durationMinutes} > 0`),
  check('exam_passing_range', sql`${t.passingPercent} between 0 and 100`),
]);

export const examQuestion = pgTable('exam_question', {
  examId: integer('exam_id').notNull().references(() => exam.id, { onDelete: 'cascade' }),
  questionId: integer('question_id').notNull().references(() => question.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
}, (t) => [primaryKey({ columns: [t.examId, t.questionId] })]);

export const examAttempt = pgTable('exam_attempt', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  examId: integer('exam_id').notNull().references(() => exam.id, { onDelete: 'cascade' }),
  status: examStatusEnum('status').notNull().default('in_progress'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  // The server's deadline; answers after it are refused and the attempt is auto-submitted.
  deadlineAt: timestamp('deadline_at', { withTimezone: true }).notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  score: integer('score'),
  total: integer('total').notNull(),
}, (t) => [index('exam_attempt_user_idx').on(t.userId, t.examId)]);

export const examAnswer = pgTable('exam_answer', {
  attemptId: integer('attempt_id').notNull().references(() => examAttempt.id, { onDelete: 'cascade' }),
  questionId: integer('question_id').notNull().references(() => question.id, { onDelete: 'cascade' }),
  response: jsonb('response').$type<AnswerResponse>(),
  flagged: boolean('flagged').notNull().default(false),
  correct: boolean('correct'),                       // set when the attempt is graded
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.attemptId, t.questionId] })]);

/* ---------- Practice ---------- */

export const codingChallenge = pgTable('coding_challenge', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  subjectId: integer('subject_id').notNull().references(() => subject.id, { onDelete: 'cascade' }),
  difficulty: difficultyEnum('difficulty').notNull().default('beginner'),
  language: text('language').notNull().default('javascript'),
  prompt: text('prompt').notNull(),                  // Markdown
  functionName: text('function_name').notNull(),
  starterCode: text('starter_code').notNull(),
  tests: jsonb('tests').$type<ChallengeTest[]>().notNull(),
  hints: jsonb('hints').$type<string[]>().notNull().default([]),
  xpReward: integer('xp_reward').notNull().default(50),
  published: boolean('published').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const submission = pgTable('submission', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  challengeId: integer('challenge_id').notNull().references(() => codingChallenge.id, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  passed: integer('passed').notNull(),
  total: integer('total').notNull(),
  createdAt: createdAt(),
}, (t) => [index('submission_user_idx').on(t.userId, t.challengeId)]);

// Files saved from the IDE playground.
export const codeFile = pgTable('code_file', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  content: text('content').notNull(),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex('code_file_user_name').on(t.userId, t.name)]);

/* ---------- Progress ---------- */

export const lessonProgress = pgTable('lesson_progress', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  lessonId: integer('lesson_id').notNull().references(() => lesson.id, { onDelete: 'cascade' }),
  status: progressStatusEnum('status').notNull().default('in_progress'),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.lessonId] })]);

export const bookProgress = pgTable('book_progress', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  bookId: integer('book_id').notNull().references(() => book.id, { onDelete: 'cascade' }),
  lastSectionId: integer('last_section_id').references(() => bookSection.id, { onDelete: 'set null' }),
  sectionsRead: jsonb('sections_read').$type<number[]>().notNull().default([]),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.bookId] })]);

export const note = pgTable('note', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  sectionId: integer('section_id').notNull().references(() => bookSection.id, { onDelete: 'cascade' }),
  highlight: text('highlight'),                      // the highlighted passage, if any
  body: text('body').notNull(),
  createdAt: createdAt(),
}, (t) => [index('note_user_section_idx').on(t.userId, t.sectionId)]);

export const bookmark = pgTable('bookmark', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  sectionId: integer('section_id').notNull().references(() => bookSection.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.sectionId] })]);

/* ---------- Gamification ---------- */

export const badge = pgTable('badge', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  icon: text('icon').notNull(),
  // Machine-readable rule, checked by services/gamification: e.g. { kind: 'quiz_perfect' }
  rule: jsonb('rule').$type<BadgeRule>().notNull(),
  createdAt: createdAt(),
});

export const userBadge = pgTable('user_badge', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  badgeId: integer('badge_id').notNull().references(() => badge.id, { onDelete: 'cascade' }),
  earnedAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.badgeId] })]);

/* ---------- NEXA ---------- */

export const wittyResponse = pgTable('witty_response', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(),              // general | git | sql | networking | security | programming
  context: wittyContextEnum('context').notNull(),
  response: text('response').notNull(),
  language: lineLanguageEnum('language').notNull(),
  humorLevel: humorModeEnum('humor_level').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('witty_lookup_idx').on(t.context, t.language, t.humorLevel, t.active)]);

export const tutorConversation = pgTable('tutor_conversation', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('conversation_user_idx').on(t.userId, t.updatedAt)]);

export const tutorMessage = pgTable('tutor_message', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id').notNull().references(() => tutorConversation.id, { onDelete: 'cascade' }),
  role: messageRoleEnum('role').notNull(),
  content: text('content').notNull(),
  createdAt: createdAt(),
}, (t) => [index('message_conversation_idx').on(t.conversationId, t.createdAt)]);

/* ---------- Admin ---------- */

export const adminAction = pgTable('admin_action', {
  id: serial('id').primaryKey(),
  adminId: text('admin_id').references(() => user.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index('admin_action_created_idx').on(t.createdAt)]);

// Settings an admin can change: NEXA's humor defaults, AI on/off, exam hints.
export const appSetting = pgTable('app_setting', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

/* ---------- JSON column types ---------- */

export type VideoCheckpoint = { at: number; prompt: string; options: string[]; answer: number; explanation: string };
export type QuestionAnswer = number | number[] | string[];
export type AnswerResponse = number | number[] | string;
export type ChallengeTest = { name: string; args: unknown[]; expected: unknown };
export type BadgeRule =
  | { kind: 'xp_total'; min: number }
  | { kind: 'streak'; days: number }
  | { kind: 'quiz_perfect' }
  | { kind: 'quizzes_completed'; min: number }
  | { kind: 'challenge_passed'; min: number }
  | { kind: 'subject_lessons'; subject: string; min: number }
  | { kind: 'wrong_then_right' }
  | { kind: 'exam_passed' }
  | { kind: 'git_lab' };
