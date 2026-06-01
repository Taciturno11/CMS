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

export default function ClientScreensPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [d, l] = await Promise.all([listMyDevices(), listLocations()]);
        setDevices(d);
        setLocations(l);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const locMap = new Map(locations.map((l) => [l.id, l]));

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
        <p className="mt-1 text-sm text-slate-500">{devices.length} dispositivo{devices.length !== 1 ? "s" : ""} registrado{devices.length !== 1 ? "s" : ""}</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {devices.map((device) => {
          const loc = device.location_id ? locMap.get(device.location_id) : null;
          const online = isOnline(device);
          const screenCount = (device as Device & { screen_count?: number }).screen_count ?? 0;

          return (
            <article key={device.device_id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-950" title={device.device_id}>{device.device_id.slice(0, 20)}...</p>
                  <p className="mt-1 text-xs text-slate-500">{loc?.name ?? "Sin sede"}</p>
                </div>
                <StatusBadge tone={online ? "success" : "warning"}>{online ? "Online" : "Offline"}</StatusBadge>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-400">Pantallas</p>
                  <p className="font-semibold text-slate-950">{screenCount}</p>
                </div>
                <div>
                  <p className="text-slate-400">Modo</p>
                  <p className="font-semibold text-slate-950 capitalize">{device.mode === "tv_live" ? "TV Live" : device.mode === "videowall" ? "Videowall" : device.mode || "—"}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
