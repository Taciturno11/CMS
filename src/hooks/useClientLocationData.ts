import { useEffect, useState } from "react";
import type { Location } from "../features/locations/locationApi";
import { listLocations } from "../features/locations/locationApi";
import { listMyDevices } from "../features/devices/deviceApi";
import type { Device } from "../features/devices/types";

type ScreenLayout = {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  status: string;
  orientation: string;
};

type LocationWithLayout = Location & {
  screens: number;
  online: number;
  offline: number;
  layout: ScreenLayout[];
};

function buildScreenLayouts(deviceCount: number, screenCount: number): ScreenLayout[] {
  if (screenCount === 0) return [];
  const layouts: ScreenLayout[] = [];
  const positions = [
    { x: 8, y: 14, w: 34, h: 22 },
    { x: 54, y: 12, w: 28, h: 18 },
    { x: 12, y: 55, w: 24, h: 18 },
    { x: 58, y: 52, w: 20, h: 30 },
  ];
  for (let i = 0; i < screenCount; i++) {
    const pos = positions[i % positions.length];
    layouts.push({
      id: `screen-${deviceCount}-${i}`,
      name: `Pantalla ${i + 1}`,
      x: pos.x + (i * 3) % 20,
      y: pos.y,
      w: pos.w,
      h: pos.h,
      status: "Online",
      orientation: i % 2 === 0 ? "Horizontal" : "Vertical",
    });
  }
  return layouts;
}

type UseClientLocationDataResult = {
  locations: LocationWithLayout[];
  loading: boolean;
  error: string | null;
};

export function useClientLocationData(): UseClientLocationDataResult {
  const [locations, setLocations] = useState<LocationWithLayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [rawLocations, devices] = await Promise.all([
          listLocations(),
          listMyDevices(),
        ]);

        if (cancelled) return;

        const devicesByLocation = new Map<string, Device[]>();
        for (const device of devices) {
          if (!device.location_id) continue;
          const list = devicesByLocation.get(device.location_id) ?? [];
          list.push(device);
          devicesByLocation.set(device.location_id, list);
        }

        const enriched = rawLocations.map((loc) => {
          const locDevices = devicesByLocation.get(loc.id) ?? [];
          const totalScreens = locDevices.reduce((sum, d) => sum + ((d as Device & { screen_count?: number }).screen_count ?? 0), 0);
          const onlineCount = locDevices.filter(
            (d) => d.last_seen_at && Date.now() - new Date(d.last_seen_at).getTime() < 5 * 60 * 1000
          ).length;

          return {
            ...loc,
            screens: totalScreens,
            online: onlineCount,
            offline: totalScreens - onlineCount,
            layout: buildScreenLayouts(locDevices.length, totalScreens),
          };
        });

        setLocations(enriched);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error al cargar sedes.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  return { locations, loading, error };
}
