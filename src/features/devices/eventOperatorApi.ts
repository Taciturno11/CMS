import { buildAuthHeaders } from "../../lib/authSessionStorage";
import type { MediaItem } from "../media/types";
import type { DeviceTvLiveEventPayload } from "./deviceApi";
import type { TvLiveEvent } from "./types";

async function handleResponse<T>(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.error || "No se pudo completar la solicitud.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

export async function getOperatorEvent(deviceId: string) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  return (await handleResponse<{ data: TvLiveEvent }>(response)).data;
}

export async function saveOperatorEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event`, {
    method: "PUT",
    headers: { ...buildAuthHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return (await handleResponse<{ data: TvLiveEvent }>(response)).data;
}

export async function launchOperatorEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event/launch`, {
    method: "POST",
    headers: { ...buildAuthHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return (await handleResponse<{ data: TvLiveEvent }>(response)).data;
}

export async function stopOperatorEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event/stop`, {
    method: "POST",
    headers: { ...buildAuthHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return (await handleResponse<{ data: TvLiveEvent }>(response)).data;
}

export async function uploadOperatorEventMedia(deviceId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event/media`, {
    method: "POST",
    headers: buildAuthHeaders(),
    body: formData,
  });
  return handleResponse<MediaItem>(response);
}
