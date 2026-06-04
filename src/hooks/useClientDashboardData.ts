import { useEffect, useState } from "react";
import type { Client } from "../features/clients/clientApi";
import { getMyClient } from "../features/clients/clientApi";
import { listLocations } from "../features/locations/locationApi";
import { listMyDevices } from "../features/devices/deviceApi";
import type { Device } from "../features/devices/types";

export type ClientDashboardChartItem = {
  name: string;
  value: number;
};

export type ClientDashboardLocationRow = {
  id: string;
  name: string;
  address: string | null;
  agents: number;
  onlineAgents: number;
  screens: number;
  status: "online" | "offline" | "empty" | "partial";
};

type DashboardData = {
  client: Client | null;
  locationsCount: number;
  devicesCount: number;
  screensCount: number;
  onlineCount: number;
  offlineCount: number;
  readyCount: number;
  identifyingCount: number;
  provisioningCount: number;
  onlinePercent: number;
  locationRows: ClientDashboardLocationRow[];
  screensByLocationData: ClientDashboardChartItem[];
  agentsByModeData: ClientDashboardChartItem[];
  loading: boolean;
  error: string | null;
};

const FIVE_MINUTES = 5 * 60 * 1000;

function isOnline(device: Device): boolean {
  if (!device.last_seen_at) return false;
  const elapsed = Date.now() - new Date(device.last_seen_at).getTime();
  return elapsed < FIVE_MINUTES;
}

function getScreenCount(device: Device): number {
  return (device as Device & { screen_count?: number }).screen_count ?? 0;
}

function getModeLabel(mode: string | null | undefined): string {
  const labels: Record<string, string> = {
    individual: "Individual",
    menu: "Menu",
    videowall: "Videowall",
    tv_live: "TV Live",
  };

  if (!mode) return "Sin modo";
  return labels[mode] ?? mode;
}

export function useClientDashboardData(): DashboardData {
  const [client, setClient] = useState<Client | null>(null);
  const [locationsCount, setLocationsCount] = useState(0);
  const [devicesCount, setDevicesCount] = useState(0);
  const [screensCount, setScreensCount] = useState(0);
  const [onlineCount, setOnlineCount] = useState(0);
  const [offlineCount, setOfflineCount] = useState(0);
  const [readyCount, setReadyCount] = useState(0);
  const [identifyingCount, setIdentifyingCount] = useState(0);
  const [provisioningCount, setProvisioningCount] = useState(0);
  const [onlinePercent, setOnlinePercent] = useState(0);
  const [locationRows, setLocationRows] = useState<ClientDashboardLocationRow[]>([]);
  const [screensByLocationData, setScreensByLocationData] = useState<ClientDashboardChartItem[]>([]);
  const [agentsByModeData, setAgentsByModeData] = useState<ClientDashboardChartItem[]>([]);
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

        const totalScreens = devices.reduce((sum, device) => sum + getScreenCount(device), 0);
        const onlineDevices = devices.filter(isOnline);
        const readyDevices = devices.filter((device) => device.state === "ready");
        const identifyingDevices = devices.filter((device) => device.state === "identify_screens");
        const provisioningDevices = devices.filter((device) => device.state === "provisioning");

        const rows = locations.map((location) => {
          const locationDevices = devices.filter((device) => device.location_id === location.id);
          const locationOnline = locationDevices.filter(isOnline).length;
          const locationScreens = locationDevices.reduce((sum, device) => sum + getScreenCount(device), 0);
          const status: ClientDashboardLocationRow["status"] =
            locationDevices.length === 0
              ? "empty"
              : locationOnline === 0
                ? "offline"
                : locationOnline === locationDevices.length
                  ? "online"
                  : "partial";

          return {
            id: location.id,
            name: location.name,
            address: location.address,
            agents: locationDevices.length,
            onlineAgents: locationOnline,
            screens: locationScreens,
            status,
          };
        });

        const modeCounts = devices.reduce<Record<string, number>>((acc, device) => {
          const label = getModeLabel(device.mode);
          acc[label] = (acc[label] ?? 0) + 1;
          return acc;
        }, {});

        setScreensCount(totalScreens);
        setOnlineCount(onlineDevices.length);
        setOfflineCount(Math.max(devices.length - onlineDevices.length, 0));
        setReadyCount(readyDevices.length);
        setIdentifyingCount(identifyingDevices.length);
        setProvisioningCount(provisioningDevices.length);
        setOnlinePercent(devices.length > 0 ? Math.round((onlineDevices.length / devices.length) * 100) : 0);
        setLocationRows(rows);
        setScreensByLocationData(rows.map((row) => ({ name: row.name, value: row.screens })));
        setAgentsByModeData(Object.entries(modeCounts).map(([name, value]) => ({ name, value })));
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

  return {
    client,
    locationsCount,
    devicesCount,
    screensCount,
    onlineCount,
    offlineCount,
    readyCount,
    identifyingCount,
    provisioningCount,
    onlinePercent,
    locationRows,
    screensByLocationData,
    agentsByModeData,
    loading,
    error,
  };
}
