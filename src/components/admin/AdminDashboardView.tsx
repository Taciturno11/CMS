import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { adminMockData } from "../../data/mock/adminMockData";
import { ChartCard, MaterialIcon, StatsCard, StatusBadge } from "./adminShared";

export default function AdminDashboardView({
  adminTotals,
  scenes,
  activeScenes,
  activeMediaItems,
  onCreateContent,
  onOpenEditor,
  onToggleScene,
}) {
  return (
    <section className="grid min-w-0 content-start gap-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Clientes activos" value={adminTotals.clients} supporting="Cuentas operativas demo" icon="groups" tone="blue" />
        <StatsCard label="Sedes" value={adminTotals.locations} supporting="Locales administrados" icon="storefront" tone="sky" />
        <StatsCard label="Pantallas online" value={adminTotals.onlineScreens} supporting={`${adminTotals.onlinePercent}% de disponibilidad`} icon="connected_tv" tone="emerald" />
        <StatsCard label="Alertas" value={adminMockData.alerts.length} supporting={`${adminTotals.offlineScreens} pantallas offline`} icon="warning" tone="amber" />
      </div>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <ChartCard title="Disponibilidad semanal" description="Online/offline acumulado de pantallas demo.">
          <ResponsiveContainer width="100%" height="100%" debounce={180}>
            <AreaChart data={adminMockData.uptimeTrend}>
              <defs>
                <linearGradient id="onlineGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip />
              <Area type="monotone" dataKey="online" stroke="#2563eb" fill="url(#onlineGradient)" strokeWidth={3} />
              <Area type="monotone" dataKey="offline" stroke="#ef4444" fill="#fee2e2" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Reproducciones" description="Volumen demo de contenidos servidos.">
          <ResponsiveContainer width="100%" height="100%" debounce={180}>
            <BarChart data={adminMockData.playbackTrend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip />
              <Bar dataKey="plays" fill="#38bdf8" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Clientes</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Estado general por cuenta</h2>
            </div>
            <button className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700" type="button">
              <MaterialIcon className="text-base">add</MaterialIcon>
              Nuevo cliente
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Cliente</th>
                  <th className="px-5 py-3 font-semibold">Plan</th>
                  <th className="px-5 py-3 font-semibold">Sedes</th>
                  <th className="px-5 py-3 font-semibold">Pantallas</th>
                  <th className="px-5 py-3 font-semibold">Online</th>
                  <th className="px-5 py-3 font-semibold">Ultima publicacion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {adminMockData.clients.map((client) => (
                  <tr key={client.id} className="hover:bg-sky-50/50">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-950">{client.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{client.city}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">{client.plan}</td>
                    <td className="px-5 py-4 text-sm font-medium text-slate-900">{client.locations}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{client.screens}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="text-sm font-medium text-slate-900">{client.onlineScreens}</span>
                        {client.offlineScreens > 0 ? <span className="text-xs text-red-600">/{client.offlineScreens} offline</span> : null}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-500">{client.lastPublish}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Salud operativa</p>
              <h2 className="mt-1 text-lg font-semibold text-slate-950">{adminTotals.onlinePercent}% online</h2>
            </div>
            <div className="grid h-11 w-11 place-items-center rounded-lg bg-sky-50 text-blue-600 ring-1 ring-sky-100">
              <MaterialIcon>monitor_heart</MaterialIcon>
            </div>
          </div>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-600" style={{ width: `${adminTotals.onlinePercent}%` }} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-md bg-emerald-50 p-3">
              <p className="text-xs text-emerald-700">Online</p>
              <p className="mt-1 text-xl font-semibold text-emerald-900">{adminTotals.onlineScreens}</p>
            </div>
            <div className="rounded-md bg-red-50 p-3">
              <p className="text-xs text-red-700">Offline</p>
              <p className="mt-1 text-xl font-semibold text-red-900">{adminTotals.offlineScreens}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Contenido demo local</h2>
            <p className="mt-1 text-sm text-slate-500">
              Herramientas actuales para probar player mientras crece modulo por cliente. {activeMediaItems} medios / {activeScenes} escenas activas.
            </p>
          </div>
          <button className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:text-blue-700" type="button" onClick={onCreateContent}>
            <MaterialIcon className="text-base">add</MaterialIcon>
            Nuevo contenido
          </button>
        </div>

        <div className="grid gap-3 xl:grid-cols-2">
          {scenes.map((scene) => (
            <div key={scene.editorKey} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-white text-blue-600 ring-1 ring-slate-200">
                    <MaterialIcon>{scene.icon}</MaterialIcon>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-950">{scene.name}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.14em] text-slate-400">{scene.type}</p>
                    <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-500">{scene.summary}</p>
                  </div>
                </div>
                <StatusBadge tone={scene.enabled ? "success" : "neutral"}>{scene.enabled ? "Activa" : "Pausada"}</StatusBadge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500">{scene.duration}</span>
                <div className="flex gap-2">
                  <button className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:text-blue-700" type="button" onClick={() => onToggleScene(scene.editorKey)}>
                    {scene.enabled ? "Pausar" : "Activar"}
                  </button>
                  <button className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700" type="button" onClick={() => onOpenEditor(scene.editorKey)}>
                    Editar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}
