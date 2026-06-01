import { useEffect, useState } from "react";
import type { Client } from "../features/clients/clientApi";
import { getMyClient } from "../features/clients/clientApi";
import { listLocations } from "../features/locations/locationApi";
import { listMyDevices } from "../features/devices/deviceApi";
import type { Device } from "../features/devices/types";

type DashboardData = {
  client: Client | null;
  locationsCount: number;
  devicesCount: number;
  screensCount: number;
  onlineCount: number;
  loading: boolean;
  error: string | null;
};

const FIVE_MINUTES = 5 * 60 * 1000;

function isOnline(device: Device): boolean {
  if (!device.last_seen_at) return false;
  const elapsed = Date.now() - new Date(device.last_seen_at).getTime();
  return elapsed < FIVE_MINUTES;
}

export function useClientDashboardData(): DashboardData {
  const [client, setClient] = useState<Client | null>(null);
  const [locationsCount, setLocationsCount] = useState(0);
  const [devicesCount, setDevicesCount] = useState(0);
  const [screensCount, setScreensCount] = useState(0);
  const [onlineCount, setOnlineCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [clientData, locations, devices] = await Promise.all([
          getMyClient(),
          listLocations(),
          listMyDevices(),
        ]);

        if (cancelled) return;

        setClient(clientData);
        setLocationsCount(locations.length);
        setDevicesCount(devices.length);
        setScreensCount(
          devices.reduce((sum, d) => sum + ((d as Device & { screen_count?: number }).screen_count ?? 0), 0)
        );
        setOnlineCount(devices.filter(isOnline).length);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error al cargar datos del dashboard.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  return { client, locationsCount, devicesCount, screensCount, onlineCount, loading, error };
}
