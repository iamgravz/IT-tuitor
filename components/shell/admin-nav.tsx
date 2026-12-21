import { getCurrentUser } from '@/lib/auth/session';
import { AdminNavList } from './sidebar';

/** Rendered on the server, and only for admins. Every admin page and action also checks the role itself. */
export async function AdminNav() {
  const user = await getCurrentUser();
  if (user?.role !== 'ADMIN') return null;
  return <div className="mt-4"><AdminNavList /></div>;
}
