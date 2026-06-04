import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../../components/ui/Card";
import type { Device } from "../../features/devices/types";
import { listMyDevices } from "../../features/devices/deviceApi";
import type { Location } from "../../features/locations/locationApi";
import { listLocations } from "../../features/locations/locationApi";

function timeAgo(dateString: string | null): string {
  if (!dateString) return "Sin registro";

  const diff = Date.now() - new Date(dateString).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "hace segundos";
  if (minutes < 60) return `hace ${minutes}min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours}h`;

  return `hace ${Math.floor(hours / 24)}d`;
}

function isOnline(device: Device): boolean {
  if (!device.last_seen_at) return false;
  return Date.now() - new Date(device.last_seen_at).getTime() < 5 * 60 * 1000;
}

function modeLabel(mode: string): string {
  if (mode === "videowall") return "Videowall";
  if (mode === "tv_live") return "TV Live";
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

function getScreenCount(device: Device) {
  return (device as Device & { screen_count?: number }).screen_count ?? 0;
}

export default function ClientLocationsPage() {
  const navigate = useNavigate();
  const [locations, setLocations] = useState<Location[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [nextLocations, nextDevices] = await Promise.all([listLocations(), listMyDevices()]);
        if (cancelled) return;

        setLocations(nextLocations);
        setDevices(nextDevices);
        setSelectedLocationId((current) => current || nextLocations[0]?.id || "");
      } catch {
        if (!cancelled) setError("No se pudieron cargar tus sedes.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  const sortedLocations = useMemo(() => [...locations].sort((a, b) => a.name.localeCompare(b.name)), [locations]);
  const selectedLocation = sortedLocations.find((location) => location.id === selectedLocationId) ?? sortedLocations[0] ?? null;
  const locationDevices = useMemo(
    () => devices.filter((device) => device.location_id === selectedLocation?.id),
    [devices, selectedLocation?.id],
  );

  if (loading) {
    return <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm font-semibold text-slate-500 shadow-sm">Cargando sedes...</p>;
  }

  if (error) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">{error}</p>;
  }

  if (!sortedLocations.length) {
    return (
      <Card>
        <div className="py-10 text-center">
          <span className="material-symbols-outlined text-4xl text-slate-300">storefront</span>
          <p className="mt-2 font-semibold text-slate-950">No hay sedes registradas.</p>
          <p className="mt-1 text-sm text-slate-500">Cuando Unitek vincule tus sedes, apareceran aqui.</p>
        </div>
      </Card>
    );
  }

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        {sortedLocations.map((location) => {
          const locationDeviceCount = devices.filter((device) => device.location_id === location.id).length;
          const hasOnlineDevice = devices.some((device) => device.location_id === location.id && isOnline(device));
          const isSelected = location.id === selectedLocation?.id;

          return (
            <button
              key={location.id}
              type="button"
              onClick={() => setSelectedLocationId(location.id)}
              className={`flex items-center gap-2.5 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                isSelected ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
              }`}
            >
              <span className="material-symbols-outlined text-lg">storefront</span>
              <span>{location.name}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">{locationDeviceCount}</span>
              <span className={`h-2 w-2 rounded-full ${hasOnlineDevice ? "bg-emerald-500" : "bg-red-500"}`} />
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {!locationDevices.length ? (
          <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <span className="material-symbols-outlined text-4xl text-slate-300">devices</span>
            <p className="mt-2 font-semibold text-slate-950">No hay agentes vinculados a esta sede.</p>
            <p className="mt-1 text-sm text-slate-500">Cuando Unitek vincule un Agent, podras gestionar su contenido aqui.</p>
          </div>
        ) : null}

        {locationDevices.map((device) => {
          const online = isOnline(device);
          const screenCount = getScreenCount(device);
          const displayName = device.player_id || device.enrollment_code || "Agente sin nombre";
          const currentModeLabel = modeLabel(device.mode);

          return (
            <article
              key={device.device_id}
              className="group relative overflow-hidden rounded-2xl border border-slate-300 bg-[#F8F9FA] p-4 shadow-[0_14px_32px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_18px_42px_rgba(15,23,42,0.16)]"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-br from-sky-100/70 via-white to-transparent" />

              <div className="relative flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <img className="h-8 w-8 object-contain transition group-hover:scale-105" src="/computadora.webp" alt="" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold text-slate-900" title={displayName}>
                      {displayName}
                    </p>
                    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <span className="material-symbols-outlined text-sm text-blue-500">storefront</span>
                      <span className="truncate">{selectedLocation?.name ?? "Sin sede"}</span>
                    </div>
                  </div>
                </div>

                <div className="grid shrink-0 justify-items-end gap-1">
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${online ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200"}`}>
                    {online ? "Online" : "Offline"}
                  </span>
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
                  {online ? "Conectado recientemente" : "Sin conexion reciente"} · Ultimo: {timeAgo(device.last_seen_at)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/client/locations/device/${encodeURIComponent(device.device_id)}?from=locations`)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                <span className="material-symbols-outlined text-base">dashboard</span>
                Gestionar contenido
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
