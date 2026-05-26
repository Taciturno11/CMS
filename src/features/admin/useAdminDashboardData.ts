import { useEffect, useMemo, useState } from "react";
import { listClients, type Client } from "../clients/clientApi";
import { listDevices } from "../devices/deviceApi";
import type { Device, DeviceState } from "../devices/types";
import { listLocations, type Location } from "../locations/locationApi";
import { listMedia } from "../media/mediaApi";
import type { MediaItem } from "../media/types";
import { listUsers, type ManagedUser } from "../users/userApi";

export type DashboardAlert = {
  id: string;
  severity: "Alta" | "Media" | "Baja";
  title: string;
  detail: string;
  time: string;
};

export type DashboardActivity = {
  id: string;
  action: string;
  actor: string;
  target: string;
  time: string;
};

export type DashboardClientRow = {
  id: string;
  name: string;
  status: Client["status"];
  locations: number;
  agents: number;
  onlineAgents: number;
  offlineAgents: number;
  lastActivity: string;
};

export type DashboardChartItem = {
  name: string;
  value: number;
};

export type DashboardTotals = {
  activeClients: number;
  activeLocations: number;
  activeUsers: number;
  totalAgents: number;
  onlineAgents: number;
  offlineAgents: number;
  onlinePercent: number;
  provisioningAgents: number;
  identifyScreensAgents: number;
  readyAgents: number;
  mediaFiles: number;
  alerts: number;
};

export type AdminDashboardData = {
  totals: DashboardTotals;
  clientRows: DashboardClientRow[];
  agentStateData: DashboardChartItem[];
  agentsByClientData: DashboardChartItem[];
  entityData: DashboardChartItem[];
  mediaTypeData: DashboardChartItem[];
  alerts: DashboardAlert[];
  activity: DashboardActivity[];
};

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

function isDeviceOnline(lastSeenAt: string | null) {
  if (!lastSeenAt) return false;
  return Date.now() - new Date(lastSeenAt).getTime() < ONLINE_WINDOW_MS;
}

function formatRelativeTime(value: string | null) {
  if (!value) return "Sin registro";

  const diffMs = Date.now() - new Date(value).getTime();
  const diffMinutes = Math.max(0, Math.round(diffMs / 60_000));

  if (diffMinutes < 1) return "Ahora";
  if (diffMinutes < 60) return `Hace ${diffMinutes} min`;

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;

  const diffDays = Math.round(diffHours / 24);
  return diffDays === 1 ? "Ayer" : `Hace ${diffDays} dias`;
}

function countDevicesByState(devices: Device[], state: DeviceState) {
  return devices.filter((device) => device.state === state).length;
}

function buildClientRows(clients: Client[], locations: Location[], devices: Device[]) {
  return clients.map((client) => {
    const clientLocations = locations.filter((location) => location.clientId === client.id);
    const clientDevices = devices.filter((device) => device.client_id === client.id);
    const onlineAgents = clientDevices.filter((device) => isDeviceOnline(device.last_seen_at)).length;
    const lastUpdated = clientDevices
      .map((device) => device.updated_at || device.last_seen_at)
      .filter(Boolean)
      .sort((first, second) => new Date(second).getTime() - new Date(first).getTime())[0];

    return {
      id: client.id,
      name: client.name,
      status: client.status,
      locations: clientLocations.length,
      agents: clientDevices.length,
      onlineAgents,
      offlineAgents: clientDevices.length - onlineAgents,
      lastActivity: formatRelativeTime(lastUpdated ?? client.updatedAt),
    };
  });
}

function buildAlerts(devices: Device[]) {
  const offlineDevices = devices.filter((device) => !isDeviceOnline(device.last_seen_at));
  const provisioningDevices = devices.filter((device) => device.state === "provisioning");
  const unassignedDevices = devices.filter((device) => !device.client_id || !device.location_id);
  const alerts: DashboardAlert[] = [];

  if (offlineDevices.length) {
    alerts.push({
      id: "offline-devices",
      severity: "Alta",
      title: `${offlineDevices.length} agentes offline`,
      detail: "Agentes sin heartbeat reciente.",
      time: formatRelativeTime(offlineDevices[0]?.last_seen_at),
    });
  }

  if (provisioningDevices.length) {
    alerts.push({
      id: "provisioning-devices",
      severity: "Media",
      title: `${provisioningDevices.length} agentes pendientes`,
      detail: "Agentes registrados esperando vinculacion.",
      time: formatRelativeTime(provisioningDevices[0]?.created_at),
    });
  }

  if (unassignedDevices.length) {
    alerts.push({
      id: "unassigned-devices",
      severity: "Baja",
      title: `${unassignedDevices.length} agentes sin asignar`,
      detail: "Falta cliente o sede en algunos agentes.",
      time: formatRelativeTime(unassignedDevices[0]?.updated_at),
    });
  }

  return alerts;
}

function buildActivity(devices: Device[]) {
  return [...devices]
    .sort((first, second) => new Date(second.updated_at).getTime() - new Date(first.updated_at).getTime())
    .slice(0, 4)
    .map((device) => ({
      id: device.device_id,
      action: device.state === "provisioning" ? "Agente registrado" : "Agente actualizado",
      actor: "CMS",
      target: device.enrollment_code || device.device_id,
      time: formatRelativeTime(device.updated_at),
    }));
}

function buildAgentsByClient(clients: Client[], devices: Device[]) {
  const clientNames = new Map(clients.map((client) => [client.id, client.name]));
  const byClient = new Map<string, number>();
  for (const device of devices) {
    const label = device.client_id ? clientNames.get(device.client_id) || device.client_id : "Sin cliente";
    byClient.set(label, (byClient.get(label) ?? 0) + 1);
  }
  return Array.from(byClient, ([name, value]) => ({ name, value }));
}

function buildDashboardData(clients: Client[], locations: Location[], users: ManagedUser[], devices: Device[], media: MediaItem[]): AdminDashboardData {
  const onlineAgents = devices.filter((device) => isDeviceOnline(device.last_seen_at)).length;
  const provisioningAgents = countDevicesByState(devices, "provisioning");
  const identifyScreensAgents = countDevicesByState(devices, "identify_screens");
  const readyAgents = countDevicesByState(devices, "ready");
  const activeClients = clients.filter((client) => client.status === "active").length;
  const activeLocations = locations.filter((location) => location.status === "active").length;
  const activeUsers = users.filter((user) => user.isActive).length;
  const imageFiles = media.filter((item) => item.type === "image").length;
  const videoFiles = media.filter((item) => item.type === "video").length;
  const alerts = buildAlerts(devices);

  return {
    totals: {
      activeClients,
      activeLocations,
      activeUsers,
      totalAgents: devices.length,
      onlineAgents,
      offlineAgents: devices.length - onlineAgents,
      onlinePercent: devices.length > 0 ? Math.round((onlineAgents / devices.length) * 100) : 0,
      provisioningAgents,
      identifyScreensAgents,
      readyAgents,
      mediaFiles: media.length,
      alerts: alerts.length,
    },
    clientRows: buildClientRows(clients, locations, devices),
    agentStateData: [
      { name: "Pendientes", value: provisioningAgents },
      { name: "Detectando", value: identifyScreensAgents },
      { name: "Listos", value: readyAgents },
    ],
    agentsByClientData: buildAgentsByClient(clients, devices),
    entityData: [
      { name: "Clientes", value: activeClients },
      { name: "Sedes", value: activeLocations },
      { name: "Usuarios", value: activeUsers },
      { name: "Agentes", value: devices.length },
      { name: "Media", value: media.length },
    ],
    mediaTypeData: [
      { name: "Imagenes", value: imageFiles },
      { name: "Videos", value: videoFiles },
    ],
    alerts,
    activity: buildActivity(devices),
  };
}

export default function useAdminDashboardData() {
  const [clients, setClients] = useState<Client[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setIsLoading(true);
    setError("");
    try {
      const [nextClients, nextLocations, nextUsers, nextDevices, nextMedia] = await Promise.all([listClients(), listLocations(), listUsers(), listDevices(), listMedia()]);
      setClients(nextClients);
      setLocations(nextLocations);
      setUsers(nextUsers);
      setDevices(nextDevices);
      setMedia(nextMedia);
    } catch {
      setError("No se pudo cargar el resumen administrativo.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const data = useMemo(() => buildDashboardData(clients, locations, users, devices, media), [clients, locations, users, devices, media]);

  return {
    data,
    isLoading,
    error,
    refresh,
  };
}
