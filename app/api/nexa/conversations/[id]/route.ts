import { and, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';
import { conversationMessages } from '@/services/ai/tutor';

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(_req: Request, ctx: RouteContext<'/api/nexa/conversations/[id]'>) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 });
  const id = parseId((await ctx.params).id);
  const convo = id ? await conversationMessages(user.id, id) : null;
  if (!convo) return Response.json({ error: 'Not found' }, { status: 404 });
  return Response.json(convo, { headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE(_req: Request, ctx: RouteContext<'/api/nexa/conversations/[id]'>) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 });
  const id = parseId((await ctx.params).id);
  if (!id) return Response.json({ error: 'Not found' }, { status: 404 });
  await db.delete(schema.tutorConversation).where(and(eq(schema.tutorConversation.id, id), eq(schema.tutorConversation.userId, user.id)));
  return new Response(null, { status: 204 });
}
