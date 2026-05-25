import AdminSectionViews from "../../components/admin/AdminSectionViews";
import useAdminTotals from "../../features/admin/useAdminTotals";

export default function SchedulingPage() {
  return <AdminSectionViews adminTotals={useAdminTotals()} filteredMediaItems={[]} section="programacion" />;
}
