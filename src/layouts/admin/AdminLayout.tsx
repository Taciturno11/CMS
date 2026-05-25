import { useMemo } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { ADMIN_SECTIONS } from "../../components/admin/adminShared";
import Header from "../../components/layout/Header";
import Shell from "../../components/layout/Shell";
import Sidebar from "../../components/layout/Sidebar";

type AdminLayoutProps = {
  onLogout: () => void;
};

export default function AdminLayout({ onLogout }: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const activeAdminLabel = useMemo(() => {
    if (location.pathname.startsWith("/admin/profile")) return "Perfil";
    const activeSection = ADMIN_SECTIONS.find((section) => location.pathname.startsWith(section.path));
    return activeSection?.label || "Dashboard";
  }, [location.pathname]);

  return (
    <Shell
      header={
        <Header
          activeLabel={activeAdminLabel}
          eyebrow="Dashboard administrador"
          onLogout={onLogout}
          onViewProfile={() => navigate("/admin/profile")}
          userName="Admin Unitek"
          userRoleLabel="Administrador"
        />
      }
      sidebar={<Sidebar sections={ADMIN_SECTIONS} subtitle="Centro control Unitek" />}
    >
      <Outlet />
    </Shell>
  );
}
