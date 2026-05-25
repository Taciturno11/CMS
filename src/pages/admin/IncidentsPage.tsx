import AdminSectionViews from "../../components/admin/AdminSectionViews";
import useAdminTotals from "../../features/admin/useAdminTotals";

export default function IncidentsPage() {
  return <AdminSectionViews adminTotals={useAdminTotals()} filteredMediaItems={[]} section="incidencias" />;
}
