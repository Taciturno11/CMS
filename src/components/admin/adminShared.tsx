export const ADMIN_SECTIONS = [
  { key: "dashboard", path: "/admin/dashboard", icon: "dashboard", label: "Dashboard" },
  { key: "usuarios", path: "/admin/users", icon: "manage_accounts", label: "Usuarios" },
  { key: "clientes", path: "/admin/clients", icon: "groups", label: "Clientes" },
  { key: "sedes", path: "/admin/locations", icon: "storefront", label: "Sedes" },
  { key: "pantallas", path: "/admin/screens", icon: "connected_tv", label: "Pantallas" },
  { key: "players", path: "/admin/players", icon: "deployed_code", label: "Agentes" },
  { key: "contenido", path: "/admin/content", icon: "perm_media", label: "Contenido" },
  { key: "programacion", path: "/admin/scheduling", icon: "calendar_month", label: "Programacion" },
  { key: "incidencias", path: "/admin/incidents", icon: "warning", label: "Incidencias" },
  { key: "configuracion", path: "/admin/settings", icon: "settings", label: "Configuracion" },
];

export const CHART_COLORS = ["#2563eb", "#38bdf8", "#10b981", "#f59e0b", "#ef4444"];

export function MaterialIcon({ children, className = "" }) {
  return <span className={`material-symbols-outlined ${className}`}>{children}</span>;
}

export function NavItem({ icon, label, active = false, collapsed = false, onClick }) {
  return (
    <button
      className={`app-nav-item flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
        active ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "text-slate-600 hover:bg-sky-50 hover:text-blue-700"
      }`}
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
    >
      <MaterialIcon className={active ? "text-blue-600" : "text-slate-400"}>{icon}</MaterialIcon>
      {collapsed ? null : <span className="font-medium">{label}</span>}
    </button>
  );
}

export function StatusBadge({ children, tone = "neutral" }) {
  const tones = {
    neutral: "bg-slate-100 text-slate-600",
    success: "bg-emerald-100 text-emerald-700",
    warning: "bg-amber-100 text-amber-700",
    dark: "bg-slate-950 text-white",
  };

  return (
    <span className={`app-status-badge inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function StatsCard({ label, value, supporting, icon = "analytics", tone = "blue", onClick = undefined, active = false }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 ring-blue-100",
    sky: "bg-sky-50 text-sky-700 ring-sky-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
  };

  const className = `app-stat flex items-center justify-between gap-4 rounded-lg border bg-white px-4 py-4 shadow-lg shadow-slate-300/60 transition ${
    active ? "border-blue-400 ring-4 ring-blue-500/10" : "border-slate-300"
  } ${onClick ? "cursor-pointer text-left hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-xl" : ""}`;

  const content = (
    <>
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-700">{label}</p>
        {supporting ? <p className="mt-1 text-xs leading-5 text-slate-500">{supporting}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <h3 className="text-2xl font-semibold tracking-tight text-slate-950">{value}</h3>
        <div className={`grid h-10 w-10 place-items-center rounded-lg ring-1 ${tones[tone]}`}>
          <MaterialIcon className="text-xl">{icon}</MaterialIcon>
        </div>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button className={className} type="button" onClick={onClick}>
        {content}
      </button>
    );
  }

  return (
    <div className={className}>
      {content}
    </div>
  );
}

export function ChartCard({ title, description, children, className = "" }) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      <div className="mb-4">
        <h2 className="font-semibold text-slate-950">{title}</h2>
        {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
      </div>
      <div className="h-[260px] min-w-0 overflow-hidden">{children}</div>
    </section>
  );
}

export function AdminEmptyAction({ icon, title, description }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
      <div className="mx-auto grid h-11 w-11 place-items-center rounded-lg bg-sky-50 text-blue-600">
        <MaterialIcon>{icon}</MaterialIcon>
      </div>
      <h3 className="mt-3 font-semibold text-slate-950">{title}</h3>
      <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}
