import { getCurrentUser } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { prepareTutorReply, tutorMode, tutorRequestSchema } from '@/services/ai/tutor';

/** NEXA's mode for this student: claude, offline, or locked (exam in progress). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 });
  return Response.json({ mode: await tutorMode(user.id) });
}

/** Ask NEXA. Streams plain text; the conversation id and mode come back in headers. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 });

  const limit = rateLimit(`nexa:${user.id}`, 20, 60_000);
  if (!limit.ok) {
    return Response.json({ error: `Easy there, speedrunner. Try again in ${limit.retryAfter}s. ☕` }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = tutorRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });

  const { conversationId, mode, stream } = await prepareTutorReply(user.id, parsed.data);
  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await stream.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(value));
    },
    async cancel() { await stream.return(undefined); },
  });
  return new Response(body$, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Conversation-Id': String(conversationId),
      'X-Nexa-Mode': mode,
    },
  });
}
