import type { DeviceState } from "../devices/types";
import { buildAuthHeaders } from "../../lib/authSessionStorage";

export type DetectedScreen = {
  id: string;
  output: string;
  resolution: string;
  width: number;
  height: number;
  x: number;
  y: number;
  rotation: number;
  position: string | null;
  relativeTo: string | null;
  isConfirmed: boolean;
  isDetected: boolean;
  lastReportedAt: string | null;
  missingSince: string | null;
};

export type DeviceScreensGroup = {
  deviceId: string;
  deviceName: string;
  deviceState: DeviceState;
  businessModel: string;
  mode: string;
  clientId: string | null;
  clientName: string | null;
  locationId: string | null;
  locationName: string | null;
  lastSeenAt: string | null;
  screenCount: number;
  detectedScreenCount: number;
  screens: DetectedScreen[];
};

async function handleResponse<T>(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload && typeof payload.error === "string" ? payload.error : "No se pudo cargar pantallas detectadas.";
    throw new Error(message);
  }

  return payload as T;
}

export async function listDetectedScreens() {
  const response = await fetch("/api/screens", {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await handleResponse<{ status: string; data: DeviceScreensGroup[] }>(response);
  return payload.data;
}
