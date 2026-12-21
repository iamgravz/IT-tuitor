import { getCurrentUser } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { deleteFile, filePath, listFiles, renameFile, renameSchema, resetProject, saveFile, saveFileSchema } from '@/services/ide';

async function auth() {
  const user = await getCurrentUser();
  return user ?? null;
}
const unauthorized = () => Response.json({ error: 'Not signed in' }, { status: 401 });
const noStore = { 'Cache-Control': 'no-store' };

export async function GET() {
  const user = await auth();
  if (!user) return unauthorized();
  return Response.json({ files: await listFiles(user.id) }, { headers: noStore });
}

/** Save (create or update) one file. Autosave calls this, so it is rate limited generously. */
export async function PUT(request: Request) {
  const user = await auth();
  if (!user) return unauthorized();
  if (!rateLimit(`ide:${user.id}`, 120, 60_000).ok) return Response.json({ error: 'Saving too often. Wait a moment.' }, { status: 429 });
  const parsed = saveFileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const r = await saveFile(user.id, parsed.data.name, parsed.data.content);
  return r.ok ? Response.json({ ok: true }) : Response.json({ error: r.error }, { status: 400 });
}

/** Rename, or reset the whole project to the starter files. */
export async function POST(request: Request) {
  const user = await auth();
  if (!user) return unauthorized();
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  if (body?.action === 'reset') {
    await resetProject(user.id);
    return Response.json({ files: await listFiles(user.id) });
  }
  const parsed = renameSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const r = await renameFile(user.id, parsed.data.from, parsed.data.to);
  return r.ok ? Response.json({ ok: true }) : Response.json({ error: r.error }, { status: 400 });
}

export async function DELETE(request: Request) {
  const user = await auth();
  if (!user) return unauthorized();
  const name = filePath.safeParse(new URL(request.url).searchParams.get('name'));
  if (!name.success) return Response.json({ error: 'Invalid file name' }, { status: 400 });
  await deleteFile(user.id, name.data);
  return new Response(null, { status: 204 });
}
