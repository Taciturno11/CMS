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

function ModeBadge({ mode }: { mode: string }) {
  const label = modeLabel(mode);
  const colors: Record<string, string> = {
    Videowall: "bg-sky-100 text-sky-700 ring-1 ring-sky-200",
    "TV Live": "bg-violet-100 text-violet-700 ring-1 ring-violet-200",
    Individual: "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
    Menu: "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
  };

  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${colors[label] || "bg-slate-100 text-slate-600 ring-1 ring-slate-200"}`}>
      {label}
    </span>
  );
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
  const onlineCount = locationDevices.filter((device) => isOnline(device)).length;
  const totalScreens = locationDevices.reduce((sum, device) => sum + getScreenCount(device), 0);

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

      {selectedLocation ? (
        <Card className="shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">Mis sedes</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{selectedLocation.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{selectedLocation.address || "Sin direccion registrada"}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${onlineCount > 0 ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200"}`}>
              {locationDevices.length === 0 ? "Sin equipos" : onlineCount > 0 ? "Operativa" : "Sin conexion"}
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-lg font-bold text-slate-950">{locationDevices.length}</p>
              <p className="text-xs font-semibold text-slate-500">Agentes</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-lg font-bold text-emerald-700">{onlineCount}</p>
              <p className="text-xs font-semibold text-emerald-700">Online</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-lg font-bold text-slate-600">{Math.max(0, locationDevices.length - onlineCount)}</p>
              <p className="text-xs font-semibold text-slate-500">Offline</p>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
              <p className="text-lg font-bold text-sky-700">{totalScreens}</p>
              <p className="text-xs font-semibold text-sky-700">Pantallas</p>
            </div>
          </div>
        </Card>
      ) : null}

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
          const displayName = device.player_id || device.enrollment_code || device.device_id.slice(0, 12);

          return (
            <article key={device.device_id} className={`rounded-xl border bg-white p-5 shadow-sm transition hover:shadow-md ${online ? "border-slate-200" : "border-slate-200 opacity-90"}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-blue-600">
                  <span className="material-symbols-outlined text-xl">{device.mode === "videowall" ? "dashboard" : device.mode === "tv_live" ? "live_tv" : "devices"}</span>
                </span>
                <div className="flex items-center gap-2">
                  <ModeBadge mode={device.mode} />
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${online ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200"}`}>
                    {online ? "Online" : "Offline"}
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <p className="truncate text-base font-semibold text-slate-950">{displayName}</p>
                <p className="mt-1 truncate font-mono text-[11px] text-slate-400">{device.device_id}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-slate-500">
                  <span>{screenCount} pantalla{screenCount !== 1 ? "s" : ""}</span>
                  <span>Ultimo: {timeAgo(device.last_seen_at)}</span>
                </div>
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
