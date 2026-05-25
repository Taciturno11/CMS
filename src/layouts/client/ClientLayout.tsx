import { useMemo } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Header from "../../components/layout/Header";
import Shell from "../../components/layout/Shell";
import Sidebar from "../../components/layout/Sidebar";
import { CLIENT_SECTIONS } from "./clientNavigation";

type ClientLayoutProps = {
  onLogout: () => void;
};

export default function ClientLayout({ onLogout }: ClientLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const activeLabel = useMemo(() => {
    if (location.pathname.startsWith("/client/profile")) return "Perfil";
    const activeSection = CLIENT_SECTIONS.find((section) => location.pathname.startsWith(section.path));
    return activeSection?.label || "Dashboard";
  }, [location.pathname]);

  return (
    <Shell
      header={
        <Header
          activeLabel={activeLabel}
          eyebrow="Portal cliente"
          mobileTitle="Cliente"
          onLogout={onLogout}
          onViewProfile={() => navigate("/client/profile")}
          statusLabel="Cuenta activa"
          userName="Cliente Demo"
          userRoleLabel="Cliente"
        />
      }
      sidebar={<Sidebar sections={CLIENT_SECTIONS} subtitle="Portal cliente" />}
    >
      <Outlet />
    </Shell>
  );
}
