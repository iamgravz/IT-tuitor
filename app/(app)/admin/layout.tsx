import { AdminTabs } from '@/components/admin/admin-tabs';
import { Page } from '@/components/shell/page';

// Every admin page and action checks the role on the server itself (requireAdmin / adminOrThrow);
// this layout only draws the tabs.
export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <Page width="wide">
      <div className="mb-4">
        <div className="eyebrow mb-1.5">Admin</div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-[22px]">Control room</h1>
      </div>
      <AdminTabs />
      {children}
    </Page>
  );
}
