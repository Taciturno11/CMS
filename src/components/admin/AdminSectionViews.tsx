import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { adminMockData } from "../../data/mock/adminMockData";
import { AdminEmptyAction, CHART_COLORS, ChartCard, StatsCard, StatusBadge } from "./adminShared";

export default function AdminSectionViews({
  section,
  adminTotals,
  filteredMediaItems = [],
  imageUploadInputRef = { current: null },
  videoUploadInputRef = { current: null },
  removeMediaItem = (_itemId) => {},
}) {
  if (section === "clientes") {
    return (
      <section className="col-span-full grid gap-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {adminMockData.clients.map((client) => (
            <article key={client.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-950">{client.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{client.city} / {client.plan}</p>
                </div>
                <StatusBadge tone={client.status === "Activo" ? "success" : "warning"}>{client.status}</StatusBadge>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md bg-slate-50 p-2"><p className="text-lg font-semibold">{client.locations}</p><p className="text-xs text-slate-500">Sedes</p></div>
                <div className="rounded-md bg-sky-50 p-2"><p className="text-lg font-semibold text-blue-700">{client.screens}</p><p className="text-xs text-slate-500">Pantallas</p></div>
                <div className="rounded-md bg-emerald-50 p-2"><p className="text-lg font-semibold text-emerald-700">{client.onlineScreens}</p><p className="text-xs text-slate-500">Online</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (section === "sedes") {
    return (
      <section className="col-span-full grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-950">Sedes registradas</h2>
          <div className="mt-4 grid gap-3">
            {adminMockData.locations.map((location) => (
              <div key={location.id} className="flex items-center justify-between gap-4 rounded-md border border-slate-200 p-3">
                <div>
                  <p className="font-semibold text-slate-950">{location.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{location.client}</p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold">{location.screens} pantallas</p>
                  <p className="text-xs text-slate-500">{location.online} online / {location.offline} offline</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <ChartCard title="Pantallas por sede" description="Distribucion demo por local.">
          <ResponsiveContainer width="100%" height="100%" debounce={180}>
            <BarChart data={adminMockData.locations} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis hide width={0} />
              <Bar dataKey="screens" fill="#2563eb" radius={[8, 8, 0, 0]}>
                <LabelList dataKey="screens" position="top" fill="#334155" fontSize={12} fontWeight={700} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>
    );
  }

  if (section === "pantallas") {
    return (
      <section className="col-span-full grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <ChartCard title="Pantallas por cliente" description="Volumen instalado por cuenta.">
          <ResponsiveContainer width="100%" height="100%" debounce={180}>
            <BarChart data={adminMockData.screensByClient} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis hide width={0} />
              <Bar dataKey="screens" fill="#38bdf8" radius={[8, 8, 0, 0]}>
                <LabelList dataKey="screens" position="top" fill="#334155" fontSize={12} fontWeight={700} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-950">Resumen pantallas</h2>
          <div className="mt-4 grid gap-3">
            <StatsCard label="Total" value={adminTotals.screens} supporting="Pantallas demo" icon="connected_tv" tone="blue" />
            <StatsCard label="Online" value={adminTotals.onlineScreens} supporting="Reportando ahora" icon="wifi" tone="emerald" />
            <StatsCard label="Offline" value={adminTotals.offlineScreens} supporting="Requiere soporte" icon="wifi_off" tone="rose" />
          </div>
        </div>
      </section>
    );
  }

  if (section === "players") {
    return (
      <section className="col-span-full rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="font-semibold text-slate-950">Players registrados</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {adminMockData.players.map((player) => (
            <article key={player.id} className="rounded-md border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-950">{player.id}</p>
                  <p className="mt-1 text-sm text-slate-500">{player.client} / {player.location}</p>
                  <p className="mt-1 text-xs text-slate-400">{player.screen}</p>
                </div>
                <StatusBadge tone={player.status === "Online" ? "success" : "warning"}>{player.status}</StatusBadge>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (section === "contenido") {
    return (
      <section className="col-span-full grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-slate-950">Biblioteca demo</h2>
            <div className="flex gap-2">
              <button className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:border-blue-200 hover:text-blue-700" type="button" onClick={() => imageUploadInputRef.current?.click()}>Imagen</button>
              <button className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700" type="button" onClick={() => videoUploadInputRef.current?.click()}>Video</button>
            </div>
          </div>
          <div className="grid gap-2">
            {filteredMediaItems.length > 0 ? filteredMediaItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-950">{item.name}</p>
                  <p className="text-xs uppercase text-slate-400">{item.type}</p>
                </div>
                <button className="rounded-md border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50" type="button" onClick={() => removeMediaItem(item.id)}>Quitar</button>
              </div>
            )) : <AdminEmptyAction icon="perm_media" title="Sin medios" description="Carga imagenes o videos para probar contenido demo." />}
          </div>
        </div>
        <AdminEmptyAction icon="folder_managed" title="Pendiente: contenido por cliente" description="Luego cada cliente tendra carpetas, campanas y permisos propios." />
      </section>
    );
  }

  if (section === "programacion") {
    return (
      <section className="col-span-full grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <ChartCard title="Campanas activas" description="Campanas publicadas por dia.">
          <ResponsiveContainer width="100%" height="100%" debounce={180}>
            <AreaChart data={adminMockData.playbackTrend} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="campaignsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis hide width={0} />
              <Area type="monotone" dataKey="campaigns" stroke="#2563eb" fill="url(#campaignsGradient)" strokeWidth={3}>
                <LabelList dataKey="campaigns" position="top" fill="#334155" fontSize={12} fontWeight={700} />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <AdminEmptyAction icon="calendar_month" title="Calendario MVP" description="Aqui ira programacion por cliente, sede, pantalla y rango horario." />
      </section>
    );
  }

  if (section === "incidencias") {
    return (
      <section className="col-span-full grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-950">Incidencias abiertas</h2>
          <div className="mt-4 grid gap-3">
            {adminMockData.alerts.map((alert) => (
              <div key={alert.id} className="rounded-md border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-slate-950">{alert.title}</p>
                  <span className="text-xs font-semibold text-blue-700">{alert.severity}</span>
                </div>
                <p className="mt-2 text-sm text-slate-500">{alert.detail}</p>
                <p className="mt-2 text-xs text-slate-400">{alert.time}</p>
              </div>
            ))}
          </div>
        </div>
        <ChartCard title="Tipo de incidencias" description="Mix demo de tickets abiertos.">
          <ResponsiveContainer width="100%" height="100%" debounce={180}>
            <PieChart>
              <Pie data={adminMockData.issueMix} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={4} label={({ value }) => value}>
                {adminMockData.issueMix.map((entry, index) => (
                  <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>
    );
  }

  return (
    <section className="col-span-full grid gap-5 md:grid-cols-3">
      <AdminEmptyAction icon="manage_accounts" title="Usuarios y roles" description="Admin Unitek, soporte, cliente y visor." />
      <AdminEmptyAction icon="palette" title="Paleta global" description="Azul UNITEK, celeste soporte, grises neutros." />
      <AdminEmptyAction icon="security" title="Seguridad" description="Aqui ira auth real, permisos y auditoria." />
    </section>
  );
}
