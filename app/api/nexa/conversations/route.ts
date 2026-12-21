import { getCurrentUser } from '@/lib/auth/session';
import { listConversations } from '@/services/ai/tutor';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 });
  return Response.json({ conversations: await listConversations(user.id) }, { headers: { 'Cache-Control': 'no-store' } });
}
