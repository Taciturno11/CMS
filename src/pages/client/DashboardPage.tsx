import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import useChartTheme from "../../hooks/useChartTheme";
import { useClientDashboardData } from "../../hooks/useClientDashboardData";

const statusLabels = {
  online: { label: "Operativa", tone: "success" as const },
  partial: { label: "Parcial", tone: "warning" as const },
  offline: { label: "Sin conexion", tone: "neutral" as const },
  empty: { label: "Sin agentes", tone: "neutral" as const },
};

export default function ClientDashboardPage() {
  const navigate = useNavigate();
  const chartTheme = useChartTheme();
  const {
    locationsCount,
    devicesCount,
    screensCount,
    onlineCount,
    offlineCount,
    readyCount,
    identifyingCount,
    provisioningCount,
    onlinePercent,
    locationRows,
    screensByLocationData,
    agentsByModeData,
    loading,
    error,
  } = useClientDashboardData();

  if (loading) {
    return (
      <section className="grid gap-4">
        <div className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white shadow-sm" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white shadow-sm" />
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white shadow-sm" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error}
      </section>
    );
  }

  return (
    <section className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <StatsCard label="Sedes" value={locationsCount} supporting="Locales asociados" icon="storefront" tone="blue" />
        <StatsCard label="Agentes" value={devicesCount} supporting="Android Boxes vinculados" icon="deployed_code" tone="sky" />
        <StatsCard label="Pantallas" value={screensCount} supporting="Salidas HDMI detectadas" icon="connected_tv" tone="emerald" />
        <StatsCard label="Online" value={onlineCount} supporting="Reportando ahora" icon="wifi" tone="emerald" />
        <StatsCard label="Offline" value={offlineCount} supporting={`${onlinePercent}% online`} icon="wifi_off" tone="amber" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <ChartCard title="Pantallas por sede" description="Distribucion real de salidas HDMI detectadas.">
          {screensByLocationData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={screensByLocationData} margin={{ top: 8, right: 8, left: -24, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                <XAxis dataKey="name" tick={{ fill: chartTheme.tick, fontSize: 11 }} interval={0} height={48} />
                <YAxis allowDecimals={false} tick={{ fill: chartTheme.tick, fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: chartTheme.tooltipBackground, borderColor: chartTheme.tooltipBorder, color: chartTheme.tooltipText }}
                  labelStyle={{ color: chartTheme.tooltipText }}
                />
                <Bar dataKey="value" name="Pantallas" fill={chartTheme.barFill} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-full place-items-center text-center text-sm text-slate-400">
              Aun no hay pantallas detectadas.
            </div>
          )}
        </ChartCard>

        <ChartCard title="Agentes por modo" description="Modos operativos configurados en tus agentes.">
          {agentsByModeData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agentsByModeData} layout="vertical" margin={{ top: 8, right: 16, left: 16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartTheme.grid} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: chartTheme.tick, fontSize: 11 }} />
                <YAxis dataKey="name" type="category" width={84} tick={{ fill: chartTheme.tick, fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: chartTheme.tooltipBackground, borderColor: chartTheme.tooltipBorder, color: chartTheme.tooltipText }}
                  labelStyle={{ color: chartTheme.tooltipText }}
                />
                <Bar dataKey="value" name="Agentes" fill={chartTheme.barFillSecondary} radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-full place-items-center text-center text-sm text-slate-400">
              Aun no hay agentes configurados.
            </div>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.75fr_1.25fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-blue-50 text-blue-600">
              <MaterialIcon>monitoring</MaterialIcon>
            </div>
            <div>
              <h2 className="font-semibold text-slate-950">Estado operativo</h2>
              <p className="text-sm text-slate-500">Resumen de agentes por fase.</p>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
              <span className="text-sm font-medium text-slate-600">Listos</span>
              <strong className="text-lg text-slate-950">{readyCount}</strong>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
              <span className="text-sm font-medium text-slate-600">Detectando pantallas</span>
              <strong className="text-lg text-slate-950">{identifyingCount}</strong>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
              <span className="text-sm font-medium text-slate-600">Pendientes</span>
              <strong className="text-lg text-slate-950">{provisioningCount}</strong>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div>
              <h2 className="font-semibold text-slate-950">Sedes y agentes</h2>
              <p className="text-sm text-slate-500">Vista rapida de operacion por local.</p>
            </div>
            <button
              className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100"
              type="button"
              onClick={() => navigate("/client/locations")}
            >
              <MaterialIcon className="text-base">storefront</MaterialIcon>
              Ver mis sedes
            </button>
          </div>

          {locationRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Sede</th>
                    <th className="px-4 py-3">Agentes</th>
                    <th className="px-4 py-3">Pantallas</th>
                    <th className="px-4 py-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {locationRows.map((row) => {
                    const status = statusLabels[row.status];

                    return (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-950">{row.name}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{row.address ?? "Sin direccion registrada"}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {row.onlineAgents}/{row.agents} online
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-950">{row.screens}</td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              Aun no hay sedes asociadas a tu cuenta.
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
