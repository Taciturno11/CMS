import { buildAuthHeaders } from "../../lib/authSessionStorage";

export type LocationStatus = "active" | "inactive";

export type Location = {
  id: string;
  clientId: string;
  name: string;
  address: string | null;
  status: LocationStatus;
  createdAt: string;
  updatedAt: string;
};

export type LocationPayload = {
  clientId: string;
  name: string;
  address?: string | null;
  status: LocationStatus;
};

async function handleResponse<T>(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload && typeof payload.error === "string" ? payload.error : "No se pudo completar la solicitud.";
    throw new Error(message);
  }

  return payload as T;
}

export async function listLocations(clientId?: string) {
  const query = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
  const response = await fetch(`/api/locations${query}`, {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await handleResponse<{ status: string; data: Location[] }>(response);
  return payload.data;
}

export async function createLocation(payload: LocationPayload) {
  const response = await fetch("/api/locations", {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await handleResponse<{ status: string; data: Location }>(response);
  return result.data;
}

export async function updateLocation(locationId: string, payload: Partial<Omit<LocationPayload, "clientId">>) {
  const response = await fetch(`/api/locations/${encodeURIComponent(locationId)}`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await handleResponse<{ status: string; data: Location }>(response);
  return result.data;
}
