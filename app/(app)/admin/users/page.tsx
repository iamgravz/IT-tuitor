import { Suspense } from 'react';
import { RoleSelect, SearchBox } from '@/components/admin/controls';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/session';
import { timeAgo } from '@/lib/format';
import { listUsers } from '@/services/admin';

export default function UsersPage({ searchParams }: PageProps<'/admin/users'>) {
  return (
    <>
      <div className="mb-4"><Suspense><SearchBox placeholder="Search name or email" /></Suspense></div>
      <Suspense fallback={<Skeleton className="h-64" />}><Users searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Users({ searchParams }: { searchParams: PageProps<'/admin/users'>['searchParams'] }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 80) : '';
  const users = await listUsers(q);
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full min-w-[36rem] text-[13px]">
        <thead className="border-b border-border text-left font-mono text-[11px] text-muted-foreground">
          <tr><th className="px-4 py-2 font-normal">name</th><th className="px-4 py-2 font-normal">email</th><th className="px-4 py-2 font-normal">xp</th><th className="px-4 py-2 font-normal">joined</th><th className="px-4 py-2 font-normal">role</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {users.map((u) => (
            <tr key={u.id}>
              <td className="px-4 py-2">{u.name}{u.id === admin.id ? <span className="ml-1 font-mono text-[11px] text-muted-foreground">(you)</span> : null}</td>
              <td className="px-4 py-2 text-muted-foreground">{u.email}</td>
              <td className="px-4 py-2 font-mono tabular-nums">{u.xp}</td>
              <td className="px-4 py-2 font-mono text-[12px] text-muted-foreground">{timeAgo(u.createdAt)}</td>
              <td className="px-4 py-2"><RoleSelect userId={u.id} role={u.role} self={u.id === admin.id} /></td>
            </tr>
          ))}
          {!users.length ? <tr><td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">No users match. SELECT returned 0 rows.</td></tr> : null}
        </tbody>
      </table>
    </div>
  );
}
