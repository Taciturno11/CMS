import { useClientDashboardData } from "../../hooks/useClientDashboardData";
import { StatsCard, StatusBadge } from "../../components/admin/adminShared";

export default function ClientDashboardPage() {
  const { client, locationsCount, devicesCount, screensCount, onlineCount, loading, error } = useClientDashboardData();

  if (loading) {
    return <p className="text-sm text-slate-500">Cargando...</p>;
  }

  if (error) {
    return <p className="text-sm text-red-500">{error}</p>;
  }

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Resumen cliente</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{client?.name ?? "—"}</h2>
        </div>
        {client?.status && <StatusBadge tone="success">{client.status}</StatusBadge>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Sedes" value={locationsCount} supporting="Locales asociados" icon="storefront" tone="blue" />
        <StatsCard label="Pantallas" value={screensCount} supporting="Total instaladas" icon="connected_tv" tone="sky" />
        <StatsCard label="Online" value={onlineCount} supporting="Reportando ahora" icon="wifi" tone="emerald" />
        <StatsCard label="Campañas" value={0} supporting="Activas o programadas" icon="campaign" tone="amber" />
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="font-semibold text-slate-950">Campañas recientes</h3>
        <p className="mt-2 text-sm text-slate-400">Próximamente</p>
      </section>
    </section>
  );
}
