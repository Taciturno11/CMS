import type { Device, DeviceState } from "./types";

export type AgentFilter = "all" | DeviceState | "online" | "offline";

export type AgentHardwareStats = {
  detectedScreens: number;
  missingScreens: number;
  screenResolutions: string[];
  detectedCaptures: number;
  missingCaptures: number;
  hasCaptureReport: boolean;
  configuredCaptureMissing: boolean;
};

export const AGENTS_REFRESH_INTERVAL_MS = 5000;

export const stateTones: Record<DeviceState, "neutral" | "sky" | "success" | "warning" | "dark"> = {
  provisioning: "warning",
  identify_screens: "sky",
  ready: "success",
};

export const stateCardStyles: Record<DeviceState, string> = {
  provisioning: "hover:border-amber-300",
  identify_screens: "hover:border-sky-300",
  ready: "hover:border-emerald-300",
};

export function formatDate(value: string | null) {
  if (!value) return "Sin registro";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function isOnline(lastSeenAt: string | null) {
  if (!lastSeenAt) return false;
  return Date.now() - new Date(lastSeenAt).getTime() < 2 * 60 * 1000;
}

export function getAgentStateLabel(device: Device, screenCount?: number) {
  if (device.state === "provisioning") return "Pendiente";
  if (device.state === "identify_screens" && screenCount && screenCount > 0) return "Detectadas";
  if (device.state === "identify_screens") return "Detectando";
  if (device.state === "ready" && screenCount === 0) return "Inconsistencia";
  return "Listo";
}

export function getAgentStateMessage(device: Device, screenCount?: number, hasScreenCountError = false) {
  if (hasScreenCountError) return "No se pudo verificar pantallas detectadas.";
  if (device.state === "provisioning") return "";
  if (device.state === "identify_screens" && screenCount && screenCount > 0) return "";
  if (device.state === "identify_screens") return "Esperando reporte HDMI del agente.";
  if (device.state === "ready" && screenCount === 0) {
    return "Inconsistencia: agente listo sin pantallas detectadas.";
  }
  return "";
}

export function getBusinessModelLabel(value: string) {
  if (value === "tv_publicidad") return "TV + publicidad";
  if (value === "menu_digital") return "Menu digital";
  return value || "Modelo no definido";
}

export function getModeLabel(value: string) {
  if (value === "individual") return "Individual";
  if (value === "videowall") return "Videowall";
  if (value === "tv_live") return "TV live";
  return value || "Modo no definido";
}

export function deviceSignature(device: Device) {
  return [
    device.device_id,
    device.enrollment_code,
    device.state,
    device.client_id,
    device.location_id,
    device.business_model,
    device.mode,
    device.player_id,
    device.last_seen_at,
    device.updated_at,
  ].join("|");
}

export function deviceListSignature(devices: Device[]) {
  return devices
    .map(deviceSignature)
    .sort()
    .join(";");
}

export function screenCountSignature(counts: Record<string, number>) {
  return Object.entries(counts)
    .sort(([firstId], [secondId]) => firstId.localeCompare(secondId))
    .map(([deviceId, count]) => `${deviceId}:${count}`)
    .join(";");
}

export function hardwareStatsSignature(stats: Record<string, AgentHardwareStats>) {
  return Object.entries(stats)
    .sort(([firstId], [secondId]) => firstId.localeCompare(secondId))
    .map(
      ([deviceId, item]) =>
        `${deviceId}:${item.detectedScreens}:${item.missingScreens}:${item.screenResolutions.join(",")}:${item.detectedCaptures}:${item.missingCaptures}:${item.hasCaptureReport ? 1 : 0}:${item.configuredCaptureMissing ? 1 : 0}`,
    )
    .join(";");
}
