import { adminMockData } from "../../data/mock/adminMockData";
import { MaterialIcon } from "./adminShared";

export default function DashboardSidePanel() {
  return (
    <aside className="grid content-start gap-6">
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-950">Alertas recientes</h2>
            <p className="mt-1 text-xs text-slate-500">Prioridad operativa para soporte.</p>
          </div>
          <MaterialIcon className="text-amber-500">warning</MaterialIcon>
        </div>

        <div className="grid gap-3">
          {adminMockData.alerts.map((alert) => (
            <div key={alert.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-slate-950">{alert.title}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    alert.severity === "Alta"
                      ? "bg-red-50 text-red-700"
                      : alert.severity === "Media"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-sky-50 text-sky-700"
                  }`}
                >
                  {alert.severity}
                </span>
              </div>
              <p className="mt-2 text-sm leading-5 text-slate-500">{alert.detail}</p>
              <p className="mt-2 text-xs text-slate-400">{alert.time}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-4 font-semibold text-slate-950">Actividad</h2>
        <div className="grid gap-3">
          {adminMockData.activity.map((item) => (
            <div key={item.id} className="flex gap-3 rounded-md border border-slate-200 p-3">
              <div className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-950">{item.action}</p>
                <p className="mt-1 truncate text-sm text-slate-500">{item.target}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {item.actor} / {item.time}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-4 font-semibold text-slate-950">Accesos rapidos</h2>
        <div className="grid gap-2">
          {["Crear cliente", "Registrar sede", "Registrar player"].map((label) => (
            <button
              key={label}
              className="inline-flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:text-blue-700"
              type="button"
            >
              {label}
              <MaterialIcon className="text-base">arrow_forward</MaterialIcon>
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
