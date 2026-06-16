import type { Device, DeviceContentAssignment, DeviceDetail, DeviceScreen, DeviceState, DeviceTvConfig, TvLiveEvent, TvOverlayPosition, TvOverlayVisibilityMode } from "./types";
import { buildAuthHeaders } from "../../lib/authSessionStorage";

const DEVICES_API_URL = "/devices";

async function parseJson<T>(response: Response): Promise<T | null> {
  if (!response.ok) return null;
  return response.json() as Promise<T>;
}

export async function listMyDevices() {
  const response = await fetch("/api/mydevices", {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await parseJson<{ status: string; data: Device[] }>(response);
  return payload?.data ?? [];
}

export async function getMyDevice(deviceId: string) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await parseJson<{ status: string; data: DeviceDetail }>(response);
  return payload?.data ?? null;
}

export async function updateMyDeviceContent(deviceId: string, payload: UpdateDeviceContentPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/content`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await parseJson<{ status: string; data: DeviceContentAssignment[] }>(response);
  return result?.data ?? null;
}

export async function updateMyDeviceScreen(deviceId: string, screenId: string, rotation: number) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/screens/${encodeURIComponent(screenId)}`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rotation }),
  });
  const result = await parseJson<{ status: string; data: DeviceScreen }>(response);
  return result?.data ?? null;
}

export async function updateMyDeviceScreensLayout(deviceId: string, screens: Array<{ output_name: string; x: number; y: number }>) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/screens/layout`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ screens }),
  });
  const result = await parseJson<{ status: string; data: DeviceScreen[] }>(response);
  return result?.data ?? null;
}

export async function updateMyDeviceScreensOrder(deviceId: string, order: string[]) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/screens/order`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ order }),
  });

  const result = await parseJson<{ status: string; data: DeviceScreen[] }>(response);
  return result?.data ?? null;
}

export async function updateMyDeviceTvConfig(deviceId: string, payload: UpdateDeviceTvConfigPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-config`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: DeviceTvConfig }>(response);
  return result?.data ?? null;
}

export async function getMyDeviceTvLiveEditorState(deviceId: string) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/editor-state`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });

  const result = await parseJson<{ status: string; data: DeviceTvLiveEditorState }>(response);
  return result?.data ?? null;
}

export async function saveMyDeviceTvLiveDraft(deviceId: string, payload: PublishDeviceTvLivePayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/draft`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: DeviceTvLiveEditorState }>(response);
  return result?.data ?? null;
}

export async function publishMyDeviceTvLive(deviceId: string, payload: PublishDeviceTvLivePayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/publish`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: unknown }>(response);
  return result?.data ?? null;
}

export async function discardMyDeviceTvLiveDraft(deviceId: string) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/draft`, {
    method: "DELETE",
    headers: buildAuthHeaders(),
  });

  const result = await parseJson<{ status: string; data: DeviceTvLiveEditorState }>(response);
  return result?.data ?? null;
}

export async function getMyDeviceTvLiveEvent(deviceId: string) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function saveMyDeviceTvLiveEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function launchMyDeviceTvLiveEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event/launch`, {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function stopMyDeviceTvLiveEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`/api/mydevices/${encodeURIComponent(deviceId)}/tv-live/event/stop`, {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function listDevices() {
  const response = await fetch(DEVICES_API_URL, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await parseJson<{ status: string; data: Device[] }>(response);
  return payload?.data ?? [];
}

export async function getDevice(deviceId: string) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await parseJson<{ status: string; data: DeviceDetail }>(response);
  return payload?.data ?? null;
}

export async function deleteDevice(deviceId: string) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}`, {
    method: "DELETE",
    headers: buildAuthHeaders(),
  });

  const payload = await parseJson<{ status: string; data: Device }>(response);
  return payload?.data ?? null;
}

export async function unlinkDevice(deviceId: string) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/unlink`, {
    method: "POST",
    headers: buildAuthHeaders(),
  });

  const payload = await parseJson<{ status: string; data: Device }>(response);
  return payload?.data ?? null;
}

export async function activateDevice(enrollmentCode: string) {
  return activateDeviceWithDetails({ enrollment_code: enrollmentCode });
}

export type ActivateDevicePayload = {
  enrollment_code: string;
  client_id?: string;
  location_id?: string;
  business_model?: string;
  mode?: string;
  name?: string;
};

export async function activateDeviceWithDetails(payload: ActivateDevicePayload) {
  const response = await fetch(`${DEVICES_API_URL}/activate`, {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: Device }>(response);
  return result?.data ?? null;
}

export async function updateDeviceState(deviceId: string, state: DeviceState) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/state`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ state }),
  });

  const payload = await parseJson<{ status: string; data: Device }>(response);
  return payload?.data ?? null;
}

export type UpdateDeviceDetailsPayload = {
  client_id?: string;
  location_id?: string;
  business_model?: string;
  mode?: string;
  name?: string;
};

export async function updateDeviceDetails(deviceId: string, payload: UpdateDeviceDetailsPayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/details`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: Device }>(response);
  return result?.data ?? null;
}

export type UpdateDeviceContentPayload = {
  assignments: Array<{
    target_key: string;
    content_type: "image" | "video";
    content_url: string;
    content_name: string;
    fit_mode?: "contain" | "cover" | "center";
  }>;
};

export async function updateDeviceContent(deviceId: string, payload: UpdateDeviceContentPayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/content`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: DeviceContentAssignment[] }>(response);
  return result?.data ?? null;
}

export type UpdateDeviceTvConfigPayload = {
  input_source: string;
  input_width: number;
  input_height: number;
  input_framerate: number;
  overlay_enabled: boolean;
  overlay_position: TvOverlayPosition;
  overlay_size_percent: 20 | 25;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  visibility_mode: TvOverlayVisibilityMode;
  visible_seconds: number;
  hidden_seconds: number;
  transition_seconds: number;
  overlay_playlist_enabled: boolean;
  overlay_playlist_items: TvLivePlaylistItemPayload[];
};

export type TvLivePlaylistItemPayload = {
  id: string;
  position: TvOverlayPosition;
  overlay_size_percent: 20 | 25;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  content_type: "image" | "video";
  content_url: string;
  content_name: string;
  fit_mode: "contain" | "cover" | "center";
  duration_seconds: number;
};

export type PublishDeviceTvLivePayload = {
  tv_config: UpdateDeviceTvConfigPayload;
  content: UpdateDeviceContentPayload["assignments"][number] | null;
};

export type DeviceTvLiveEditorSnapshot = {
  tv_config: UpdateDeviceTvConfigPayload;
  content: UpdateDeviceContentPayload["assignments"][number] | null;
};

export type DeviceTvLiveEditorState = {
  published: DeviceTvLiveEditorSnapshot;
  draft: DeviceTvLiveEditorSnapshot;
  has_draft: boolean;
  has_unpublished_changes: boolean;
};

export type DeviceTvLiveEventPayload = {
  content?: {
    type: "image" | "video";
    source: string;
    fit?: "contain" | "cover" | "center";
  } | null;
  audio?: {
    source?: string;
    capture_volume?: number;
    music_volume?: number;
  } | null;
};

export async function updateDeviceTvConfig(deviceId: string, payload: UpdateDeviceTvConfigPayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-config`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: DeviceTvConfig }>(response);
  return result?.data ?? null;
}

export async function getDeviceTvLiveEditorState(deviceId: string) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/editor-state`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });

  const result = await parseJson<{ status: string; data: DeviceTvLiveEditorState }>(response);
  return result?.data ?? null;
}

export async function saveDeviceTvLiveDraft(deviceId: string, payload: PublishDeviceTvLivePayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/draft`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: DeviceTvLiveEditorState }>(response);
  return result?.data ?? null;
}

export async function publishDeviceTvLive(deviceId: string, payload: PublishDeviceTvLivePayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/publish`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: unknown }>(response);
  return result?.data ?? null;
}

export async function discardDeviceTvLiveDraft(deviceId: string) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/draft`, {
    method: "DELETE",
    headers: buildAuthHeaders(),
  });

  const result = await parseJson<{ status: string; data: DeviceTvLiveEditorState }>(response);
  return result?.data ?? null;
}

export async function getDeviceTvLiveEvent(deviceId: string) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/event`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function saveDeviceTvLiveEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/event`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function launchDeviceTvLiveEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/event/launch`, {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function stopDeviceTvLiveEvent(deviceId: string, payload: DeviceTvLiveEventPayload) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/tv-live/event/stop`, {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseJson<{ status: string; data: TvLiveEvent }>(response);
  return result?.data ?? null;
}

export async function updateDeviceScreen(deviceId: string, screenId: string, rotation: number) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/screens/${encodeURIComponent(screenId)}`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rotation }),
  });

  const result = await parseJson<{ status: string; data: DeviceScreen }>(response);
  return result?.data ?? null;
}

export async function updateDeviceScreensOrder(deviceId: string, order: string[]) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/screens/order`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ order }),
  });

  const result = await parseJson<{ status: string; data: DeviceScreen[] }>(response);
  return result?.data ?? null;
}

export async function updateDeviceScreensLayout(deviceId: string, screens: Array<{ output_name: string; x: number; y: number }>) {
  const response = await fetch(`${DEVICES_API_URL}/${encodeURIComponent(deviceId)}/screens/layout`, {
    method: "PUT",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ screens }),
  });

  const result = await parseJson<{ status: string; data: DeviceScreen[] }>(response);
  return result?.data ?? null;
}
