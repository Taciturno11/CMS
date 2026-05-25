import AdminSectionViews from "../../components/admin/AdminSectionViews";
import useAdminTotals from "../../features/admin/useAdminTotals";

export default function ClientsPage() {
  return <AdminSectionViews adminTotals={useAdminTotals()} filteredMediaItems={[]} section="clientes" />;
}
