import 'server-only';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import { awardXp, type AwardResult } from './gamification';

const { book, bookSection, bookProgress, note, bookmark, subject } = schema;
const BOOK_XP = 30;

export type BookListItem = {
  id: number; slug: string; title: string; author: string; description: string; subject: string; subjectSlug: string;
  difficulty: string; minutes: number; sections: number; read: number; continuePosition: number | null; bookmarks: number;
};

export async function listBooks(userId: string): Promise<BookListItem[]> {
  const books = await db.select({
    id: book.id, slug: book.slug, title: book.title, author: book.author, description: book.description, difficulty: book.difficulty,
    minutes: book.estimatedMinutes, subject: subject.title, subjectSlug: subject.slug,
  }).from(book).innerJoin(subject, eq(subject.id, book.subjectId)).orderBy(asc(book.subjectId), asc(book.id));
  const sections = await db.select({ id: bookSection.id, bookId: bookSection.bookId, position: bookSection.position }).from(bookSection);
  const progress = await db.select().from(bookProgress).where(eq(bookProgress.userId, userId));
  const marks = await db.select({ sectionId: bookmark.sectionId }).from(bookmark).where(eq(bookmark.userId, userId));
  const markSet = new Set(marks.map((m) => m.sectionId));
  return books.map((b) => {
    const own = sections.filter((s) => s.bookId === b.id);
    const p = progress.find((x) => x.bookId === b.id);
    const ids = new Set(own.map((s) => s.id));
    return {
      ...b,
      sections: own.length,
      read: (p?.sectionsRead ?? []).filter((id) => ids.has(id)).length,
      continuePosition: own.find((s) => s.id === p?.lastSectionId)?.position ?? null,
      bookmarks: own.filter((s) => markSet.has(s.id)).length,
    };
  });
}

export type ReaderNote = { id: number; sectionId: number; highlight: string | null; body: string; createdAt: string };

export type ReaderData = {
  book: { id: number; slug: string; title: string; author: string; subject: string };
  sections: Array<{ id: number; position: number; title: string; read: boolean; bookmarked: boolean }>;
  section: { id: number; position: number; title: string; content: string };
  prev: number | null; next: number | null;
  notes: ReaderNote[];
  percent: number;
};

export async function firstOrLastPosition(userId: string, slug: string): Promise<number | null> {
  const [b] = await db.select({ id: book.id }).from(book).where(eq(book.slug, slug)).limit(1);
  if (!b) return null;
  const [p] = await db.select({ last: bookProgress.lastSectionId }).from(bookProgress).where(and(eq(bookProgress.userId, userId), eq(bookProgress.bookId, b.id)));
  const secs = await db.select({ id: bookSection.id, position: bookSection.position }).from(bookSection).where(eq(bookSection.bookId, b.id)).orderBy(asc(bookSection.position));
  return secs.find((s) => s.id === p?.last)?.position ?? secs[0]?.position ?? null;
}

export async function readerData(userId: string, slug: string, position: number): Promise<ReaderData | null> {
  const [b] = await db.select({ id: book.id, slug: book.slug, title: book.title, author: book.author, subject: subject.title })
    .from(book).innerJoin(subject, eq(subject.id, book.subjectId)).where(eq(book.slug, slug)).limit(1);
  if (!b) return null;
  const secs = await db.select().from(bookSection).where(eq(bookSection.bookId, b.id)).orderBy(asc(bookSection.position));
  const i = secs.findIndex((s) => s.position === position);
  if (i === -1) return null;
  const [p] = await db.select().from(bookProgress).where(and(eq(bookProgress.userId, userId), eq(bookProgress.bookId, b.id)));
  const read = new Set(p?.sectionsRead ?? []);
  const ids = secs.map((s) => s.id);
  const marks = await db.select({ sectionId: bookmark.sectionId }).from(bookmark).where(and(eq(bookmark.userId, userId), inArray(bookmark.sectionId, ids)));
  const markSet = new Set(marks.map((m) => m.sectionId));
  const notes = await db.select().from(note).where(and(eq(note.userId, userId), inArray(note.sectionId, ids))).orderBy(desc(note.createdAt));
  const s = secs[i];
  return {
    book: b,
    sections: secs.map((x) => ({ id: x.id, position: x.position, title: x.title, read: read.has(x.id), bookmarked: markSet.has(x.id) })),
    section: { id: s.id, position: s.position, title: s.title, content: s.content },
    prev: secs[i - 1]?.position ?? null,
    next: secs[i + 1]?.position ?? null,
    notes: notes.map((n) => ({ id: n.id, sectionId: n.sectionId, highlight: n.highlight, body: n.body, createdAt: n.createdAt.toISOString() })),
    percent: secs.length ? Math.round((secs.filter((x) => read.has(x.id)).length / secs.length) * 100) : 0,
  };
}

async function sectionBook(sectionId: number) {
  const [s] = await db.select({ id: bookSection.id, bookId: bookSection.bookId, title: book.title })
    .from(bookSection).innerJoin(book, eq(book.id, bookSection.bookId)).where(eq(bookSection.id, sectionId)).limit(1);
  return s ?? null;
}

/** Opening a section: it becomes where "continue reading" goes. Reading to the end marks it read. */
export async function recordSection(userId: string, sectionId: number, markRead: boolean): Promise<AwardResult | null> {
  const s = await sectionBook(sectionId);
  if (!s) return null;
  const [p] = await db.select().from(bookProgress).where(and(eq(bookProgress.userId, userId), eq(bookProgress.bookId, s.bookId)));
  const read = new Set(p?.sectionsRead ?? []);
  if (markRead) read.add(sectionId);
  const sectionsRead = [...read];
  await db.insert(bookProgress).values({ userId, bookId: s.bookId, lastSectionId: sectionId, sectionsRead })
    .onConflictDoUpdate({ target: [bookProgress.userId, bookProgress.bookId], set: { lastSectionId: sectionId, sectionsRead, updatedAt: new Date() } });
  if (!markRead) return null;
  const all = await db.select({ id: bookSection.id }).from(bookSection).where(eq(bookSection.bookId, s.bookId));
  if (all.every((x) => read.has(x.id))) return awardXp(userId, BOOK_XP, `Finished: ${s.title}`, { type: 'book', id: s.bookId });
  return { awarded: 0, newBadges: [] };
}

export async function toggleBookmark(userId: string, sectionId: number): Promise<boolean | null> {
  if (!(await sectionBook(sectionId))) return null;
  const removed = await db.delete(bookmark).where(and(eq(bookmark.userId, userId), eq(bookmark.sectionId, sectionId))).returning();
  if (removed.length) return false;
  await db.insert(bookmark).values({ userId, sectionId }).onConflictDoNothing();
  return true;
}

export async function addNote(userId: string, sectionId: number, body: string, highlight: string | null): Promise<ReaderNote | null> {
  if (!(await sectionBook(sectionId))) return null;
  const [n] = await db.insert(note).values({ userId, sectionId, body, highlight }).returning();
  return { id: n.id, sectionId: n.sectionId, highlight: n.highlight, body: n.body, createdAt: n.createdAt.toISOString() };
}

export async function deleteNote(userId: string, id: number): Promise<boolean> {
  const rows = await db.delete(note).where(and(eq(note.id, id), eq(note.userId, userId))).returning({ id: note.id });
  return rows.length > 0;
}

/** Everything the student wrote, newest first: for the library's "My notes" view. */
export async function allNotes(userId: string) {
  return db.select({
    id: note.id, body: note.body, highlight: note.highlight, createdAt: note.createdAt,
    section: bookSection.title, position: bookSection.position, book: book.title, slug: book.slug,
  }).from(note).innerJoin(bookSection, eq(bookSection.id, note.sectionId)).innerJoin(book, eq(book.id, bookSection.bookId))
    .where(eq(note.userId, userId)).orderBy(desc(note.createdAt)).limit(50);
}
