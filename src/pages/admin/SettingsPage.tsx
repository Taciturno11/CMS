import AdminSectionViews from "../../components/admin/AdminSectionViews";
import useAdminTotals from "../../features/admin/useAdminTotals";

export default function SettingsPage() {
  return <AdminSectionViews adminTotals={useAdminTotals()} filteredMediaItems={[]} section="configuracion" />;
}
