'use server';

import { z } from 'zod';
import { userOrThrow } from '@/lib/auth/session';
import { addNote, deleteNote, recordSection, toggleBookmark } from '@/services/library';

const id = z.number().int().positive();

export async function recordSectionAction(sectionId: number, markRead: boolean) {
  const user = await userOrThrow();
  return recordSection(user.id, id.parse(sectionId), z.boolean().parse(markRead));
}

export async function toggleBookmarkAction(sectionId: number) {
  const user = await userOrThrow();
  return toggleBookmark(user.id, id.parse(sectionId));
}

const noteInput = z.object({ sectionId: id, body: z.string().trim().max(2000), highlight: z.string().trim().max(1500).nullable() });

export async function addNoteAction(sectionId: number, body: string, highlight: string | null) {
  const user = await userOrThrow();
  const parsed = noteInput.safeParse({ sectionId, body, highlight });
  if (!parsed.success) return { ok: false as const, error: 'Notes are up to 2000 characters.' };
  if (!parsed.data.body && !parsed.data.highlight) return { ok: false as const, error: 'Write something first.' };
  const n = await addNote(user.id, parsed.data.sectionId, parsed.data.body, parsed.data.highlight || null);
  return n ? { ok: true as const, note: n } : { ok: false as const, error: 'Section not found.' };
}

export async function deleteNoteAction(noteId: number) {
  const user = await userOrThrow();
  return deleteNote(user.id, id.parse(noteId));
}
