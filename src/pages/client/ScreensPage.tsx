import { useEffect, useState } from "react";
import { StatusBadge } from "../../components/admin/adminShared";
import { listMyDevices } from "../../features/devices/deviceApi";
import { listLocations } from "../../features/locations/locationApi";
import type { Device } from "../../features/devices/types";
import type { Location } from "../../features/locations/locationApi";

function isOnline(device: Device): boolean {
  if (!device.last_seen_at) return false;
  return Date.now() - new Date(device.last_seen_at).getTime() < 5 * 60 * 1000;
}

function modeLabel(mode: string): string {
  if (mode === "tv_live") return "TV Live";
  if (mode === "videowall") return "Videowall";
  if (mode === "individual") return "Individual";
  if (mode === "menu") return "Menu";
  return mode || "Sin modo";
}

function stateLabel(state: Device["state"], screenCount: number): string {
  if (state === "provisioning") return "Pendiente";
  if (state === "identify_screens" && screenCount > 0) return "Pantallas detectadas";
  if (state === "identify_screens") return "Detectando";
  return "Listo";
}

export default function ClientScreensPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [nextDevices, nextLocations] = await Promise.all([listMyDevices(), listLocations()]);
        setDevices(nextDevices);
        setLocations(nextLocations);
      } catch {
        // El portal cliente mantiene un estado vacio si la API falla.
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  const locMap = new Map(locations.map((location) => [location.id, location]));

  if (loading) return <p className="text-sm text-slate-500">Cargando...</p>;

  if (devices.length === 0) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-400 shadow-sm">
        No hay dispositivos vinculados a tu cuenta.
      </section>
    );
  }

  return (
    <section className="grid gap-6">
      <header>
        <h2 className="text-xl font-semibold tracking-tight text-slate-950">Dispositivos y pantallas</h2>
        <p className="mt-1 text-sm text-slate-500">
          {devices.length} dispositivo{devices.length !== 1 ? "s" : ""} registrado{devices.length !== 1 ? "s" : ""}
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {devices.map((device) => {
          const loc = device.location_id ? locMap.get(device.location_id) : null;
          const online = isOnline(device);
          const screenCount = (device as Device & { screen_count?: number }).screen_count ?? 0;
          const agentName = device.player_id?.trim() || "Agente sin nombre";
          const currentModeLabel = modeLabel(device.mode);

          return (
            <article
              key={device.device_id}
              className="group relative overflow-hidden rounded-2xl border border-slate-300 bg-[#F8F9FA] p-4 shadow-[0_14px_32px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_18px_42px_rgba(15,23,42,0.16)]"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-br from-sky-100/70 via-white to-transparent" />

              <div className="flex items-start justify-between gap-3">
                <div className="relative flex min-w-0 items-start gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <img className="h-8 w-8 object-contain transition group-hover:scale-105" src="/computadora.webp" alt="" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold text-slate-900" title={agentName}>
                      {agentName}
                    </p>
                    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <span className="material-symbols-outlined text-sm text-blue-500">storefront</span>
                      <span className="truncate">{loc?.name ?? "Sin sede"}</span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-400" title={device.device_id}>
                      ID: {device.device_id.slice(0, 20)}...
                    </p>
                  </div>
                </div>

                <div className="relative grid shrink-0 justify-items-end gap-1">
                  <StatusBadge tone={online ? "success" : "warning"}>{online ? "Online" : "Offline"}</StatusBadge>
                  <span className="rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {stateLabel(device.state, screenCount)}
                  </span>
                </div>
              </div>

              <div className="relative mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold uppercase tracking-[0.12em] text-slate-500">Pantallas</p>
                    <span className="material-symbols-outlined text-base text-blue-500">connected_tv</span>
                  </div>
                  <p className="mt-1 text-xl font-extrabold text-slate-950">{screenCount}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">Salidas HDMI</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold uppercase tracking-[0.12em] text-slate-500">Modo</p>
                    <span className="material-symbols-outlined text-base text-sky-500">
                      {device.mode === "tv_live" ? "live_tv" : "dashboard"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-extrabold text-slate-950" title={currentModeLabel}>
                    {currentModeLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">Operacion actual</p>
                </div>
              </div>

              <div className="relative mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-slate-600">Estado del agente</span>
                  <span className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500" : "bg-slate-300"}`} />
                </div>
                <p className="mt-1 font-semibold text-slate-500">
                  {online ? "Conectado recientemente" : "Sin conexion reciente"}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
