import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import type { AuthSessionUser } from "../../hooks/useAuthSession";
import Header from "../../components/layout/Header";
import Shell from "../../components/layout/Shell";
import Sidebar from "../../components/layout/Sidebar";
import { CLIENT_SECTIONS } from "./clientNavigation";
import { getMyClient } from "../../features/clients/clientApi";

type ClientLayoutProps = {
  user: AuthSessionUser;
  onLogout: () => void;
};

export default function ClientLayout({ user, onLogout }: ClientLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [clientName, setClientName] = useState("Cliente");

  const activeLabel = useMemo(() => {
    if (location.pathname.startsWith("/client/profile")) return "Perfil";
    const activeSection = CLIENT_SECTIONS.find((section) => location.pathname.startsWith(section.path));
    return activeSection?.label || "Dashboard";
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;

    async function loadClientName() {
      try {
        const client = await getMyClient();
        if (!cancelled && client?.name) {
          setClientName(client.name);
        }
      } catch {
        if (!cancelled) setClientName("Cliente");
      }
    }

    loadClientName();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Shell
      header={
        <Header
          activeLabel={clientName}
          eyebrow={activeLabel}
          mobileTitle={clientName}
          onLogout={onLogout}
          onViewProfile={() => navigate("/client/profile")}
          statusLabel="Cuenta activa"
          userName={user.name}
          userRoleLabel="Cliente"
        />
      }
      sidebar={<Sidebar sections={CLIENT_SECTIONS} subtitle="Portal cliente" />}
    >
      <Outlet />
    </Shell>
  );
}
