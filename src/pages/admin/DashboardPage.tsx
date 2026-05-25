import AdminDashboardView from "../../components/admin/AdminDashboardView";
import DashboardSidePanel from "../../components/admin/DashboardSidePanel";
import useAdminTotals from "../../features/admin/useAdminTotals";

export default function DashboardPage() {
  const adminTotals = useAdminTotals();

  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_420px]">
      <AdminDashboardView
        activeMediaItems={0}
        activeScenes={0}
        adminTotals={adminTotals}
        onCreateContent={() => {}}
        onOpenEditor={() => {}}
        onToggleScene={() => {}}
        scenes={[]}
      />
      <DashboardSidePanel />
    </div>
  );
}
