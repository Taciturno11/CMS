import { buildAuthHeaders } from "../../lib/authSessionStorage";

export type ClientStatus = "active" | "inactive";

export type Client = {
  id: string;
  name: string;
  taxId: string | null;
  status: ClientStatus;
  createdAt: string;
  updatedAt: string;
};

export type ClientPayload = {
  name: string;
  taxId?: string | null;
  status: ClientStatus;
};

async function handleResponse<T>(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload && typeof payload.error === "string" ? payload.error : "No se pudo completar la solicitud.";
    throw new Error(message);
  }

  return payload as T;
}

export async function getMyClient() {
  const response = await fetch("/api/clients/me", {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await handleResponse<{ status: string; data: Client }>(response);
  return payload.data;
}

export async function listClients() {
  const response = await fetch("/api/clients", {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await handleResponse<{ status: string; data: Client[] }>(response);
  return payload.data;
}

export async function createClient(payload: ClientPayload) {
  const response = await fetch("/api/clients", {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await handleResponse<{ status: string; data: Client }>(response);
  return result.data;
}

export async function updateClient(clientId: string, payload: Partial<ClientPayload>) {
  const response = await fetch(`/api/clients/${encodeURIComponent(clientId)}`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await handleResponse<{ status: string; data: Client }>(response);
  return result.data;
}
