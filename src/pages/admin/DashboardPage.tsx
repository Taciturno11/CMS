import AdminDashboardView from "../../components/admin/AdminDashboardView";
import DashboardSidePanel from "../../components/admin/DashboardSidePanel";
import useAdminDashboardData from "../../features/admin/useAdminDashboardData";

export default function DashboardPage() {
  const { data, error, isLoading, refresh } = useAdminDashboardData();

  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_420px]">
      <AdminDashboardView data={data} error={error} isLoading={isLoading} onRefresh={refresh} />
      <DashboardSidePanel activity={data.activity} alerts={data.alerts} />
    </div>
  );
}
