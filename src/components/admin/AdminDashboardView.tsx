import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { useNavigate } from "react-router-dom";
import type { AdminDashboardData, DashboardChartItem } from "../../features/admin/useAdminDashboardData";
import useChartTheme from "../../hooks/useChartTheme";
import { ChartCard, MaterialIcon, StatsCard, StatusBadge } from "./adminShared";

type AdminDashboardViewProps = {
  data: AdminDashboardData;
  error: string;
  isLoading: boolean;
  onRefresh: () => void;
};

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="grid h-full place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-center">
      <div>
        <MaterialIcon className="text-3xl text-slate-400">insights</MaterialIcon>
        <p className="mt-2 text-sm font-semibold text-slate-700">{message}</p>
      </div>
    </div>
  );
}

function hasChartData(items: DashboardChartItem[]) {
  return items.some((item) => item.value > 0);
}

function splitChartLabel(value: string) {
  const parts = value.trim().split(/\s+/);
  if (parts.length < 2) {
    return [value.length > 12 ? `${value.slice(0, 12)}...` : value];
  }

  const firstLine = parts[0];
  const secondLine = parts.slice(1).join(" ");
  return [firstLine, secondLine].map((part) => (part.length > 12 ? `${part.slice(0, 12)}...` : part));
}

function ClientAxisTick({ color, x = 0, y = 0, payload }: { color: string; x?: number; y?: number; payload?: { value: string } }) {
  const lines = splitChartLabel(payload?.value || "");
  return (
    <text x={x} y={y + 12} textAnchor="middle" fill={color} fontSize={11}>
      {lines.map((line, index) => (
        <tspan key={`${line}-${index}`} x={x} dy={index === 0 ? 0 : 12}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

export default function AdminDashboardView({ data, error, isLoading, onRefresh }: AdminDashboardViewProps) {
  const navigate = useNavigate();
  const chartTheme = useChartTheme();
  const { totals } = data;

  return (
    <section className="grid min-w-0 content-start gap-6">
      {error ? (
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
          <button className="ml-3 underline" type="button" onClick={onRefresh}>
            Reintentar
          </button>
        </div>
      ) : null}

      {isLoading ? <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-500 shadow-sm">Cargando dashboard...</p> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Clientes activos" value={totals.activeClients} supporting="Cuentas operativas" icon="groups" tone="blue" />
        <StatsCard label="Sedes activas" value={totals.activeLocations} supporting="Locales administrados" icon="storefront" tone="sky" />
        <StatsCard label="Agentes online" value={totals.onlineAgents} supporting={`${totals.onlinePercent}% de disponibilidad`} icon="deployed_code" tone="emerald" />
        <StatsCard label="Alertas" value={totals.alerts} supporting={`${totals.offlineAgents} agentes offline`} icon="warning" tone="amber" />
      </div>

      <section className="grid gap-4 xl:grid-cols-3">
        <ChartCard title="Entidades operativas" description="Resumen real de clientes, sedes, usuarios, agentes y media.">
          {hasChartData(data.entityData) ? (
            <ResponsiveContainer width="100%" height="100%" debounce={180}>
              <BarChart data={data.entityData} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} tick={{ fill: chartTheme.tick }} />
                <YAxis allowDecimals={false} hide width={0} />
                <Bar dataKey="value" fill={chartTheme.barFillSecondary} radius={[8, 8, 0, 0]}>
                  <LabelList dataKey="value" position="top" fill={chartTheme.label} fontSize={12} fontWeight={700} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Aun no hay datos operativos." />
          )}
        </ChartCard>

        <ChartCard title="Agentes por cliente" description="Distribucion real de agentes registrados por cuenta.">
          {hasChartData(data.agentsByClientData) ? (
            <ResponsiveContainer width="100%" height="100%" debounce={180}>
              <BarChart data={data.agentsByClientData} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} height={42} tick={<ClientAxisTick color={chartTheme.tick} />} />
                <YAxis allowDecimals={false} hide width={0} />
                <Bar dataKey="value" fill={chartTheme.barFillSecondary} radius={[8, 8, 0, 0]}>
                  <LabelList dataKey="value" position="top" fill={chartTheme.label} fontSize={12} fontWeight={700} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Aun no hay agentes registrados." />
          )}
        </ChartCard>

        <ChartCard title="Agentes por estado" description="Distribucion real segun estado operativo actual.">
          {hasChartData(data.agentStateData) ? (
            <ResponsiveContainer width="100%" height="100%" debounce={180}>
              <BarChart data={data.agentStateData} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} tick={{ fill: chartTheme.tick }} />
                <YAxis allowDecimals={false} hide width={0} />
                <Bar dataKey="value" fill={chartTheme.barFill} radius={[8, 8, 0, 0]}>
                  <LabelList dataKey="value" position="top" fill={chartTheme.label} fontSize={12} fontWeight={700} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Aun no hay agentes registrados." />
          )}
        </ChartCard>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Clientes</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Estado general por cuenta</h2>
            </div>
            <button className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700" type="button" onClick={() => navigate("/admin/clients")}>
              <MaterialIcon className="text-base">add</MaterialIcon>
              Nuevo cliente
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Cliente</th>
                  <th className="px-5 py-3 font-semibold">Estado</th>
                  <th className="px-5 py-3 font-semibold">Sedes</th>
                  <th className="px-5 py-3 font-semibold">Agentes</th>
                  <th className="px-5 py-3 font-semibold">Online</th>
                  <th className="px-5 py-3 font-semibold">Ultima actividad</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.clientRows.length ? (
                  data.clientRows.map((client) => (
                    <tr key={client.id} className="hover:bg-sky-50/50">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">{client.name}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge tone={client.status === "active" ? "success" : "neutral"}>{client.status === "active" ? "Activo" : "Inactivo"}</StatusBadge>
                      </td>
                      <td className="px-5 py-4 text-sm font-medium text-slate-900">{client.locations}</td>
                      <td className="px-5 py-4 text-sm text-slate-600">{client.agents}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${client.onlineAgents > 0 ? "bg-emerald-500" : "bg-slate-300"}`} />
                          <span className="text-sm font-medium text-slate-900">{client.onlineAgents}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-500">{client.lastActivity}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-5 py-8 text-center text-sm text-slate-500" colSpan={6}>
                      Aun no hay clientes registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="app-card app-health-card rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Salud operativa</p>
              <h2 className="mt-1 text-lg font-semibold text-slate-950">{totals.onlinePercent}% online</h2>
            </div>
            <div className="app-health-icon grid h-11 w-11 place-items-center rounded-lg bg-sky-50 text-blue-600 ring-1 ring-sky-100">
              <MaterialIcon>monitor_heart</MaterialIcon>
            </div>
          </div>
          <div className="app-health-progress mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="app-health-progress-fill h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-600" style={{ width: `${totals.onlinePercent}%` }} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="app-health-metric app-health-metric-online rounded-md bg-emerald-50 p-3">
              <p className="text-xs text-emerald-700">Online</p>
              <p className="mt-1 text-xl font-semibold text-emerald-900">{totals.onlineAgents}</p>
            </div>
            <div className="app-health-metric app-health-metric-offline rounded-md bg-red-50 p-3">
              <p className="text-xs text-red-700">Offline</p>
              <p className="mt-1 text-xl font-semibold text-red-900">{totals.offlineAgents}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs font-semibold text-slate-600">
            <span className="app-health-chip app-health-chip-warning rounded-md bg-amber-50 px-2 py-2 text-amber-700">{totals.provisioningAgents} pendientes</span>
            <span className="app-health-chip app-health-chip-info rounded-md bg-sky-50 px-2 py-2 text-sky-700">{totals.identifyScreensAgents} detectando</span>
            <span className="app-health-chip app-health-chip-success rounded-md bg-emerald-50 px-2 py-2 text-emerald-700">{totals.readyAgents} listos</span>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Contenido multimedia</h2>
            <p className="mt-1 text-sm text-slate-500">
              Archivos disponibles para el player. {totals.mediaFiles} archivos / {totals.totalAgents} agentes registrados.
            </p>
          </div>
          <button className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:text-blue-700" type="button" onClick={() => navigate("/admin/content")}>
            <MaterialIcon className="text-base">perm_media</MaterialIcon>
            Ver contenido
          </button>
        </div>

        <div className="grid gap-3 xl:grid-cols-2">
          {data.mediaTypeData.map((item) => (
            <div key={item.name} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-white text-blue-600 ring-1 ring-slate-200">
                    <MaterialIcon>{item.name === "Videos" ? "movie" : "image"}</MaterialIcon>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-950">{item.name}</p>
                    <p className="mt-1 text-sm text-slate-500">Archivos reales en biblioteca</p>
                  </div>
                </div>
                <span className="text-2xl font-semibold text-slate-950">{item.value}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}
