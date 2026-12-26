import type { AuthUserRole } from "../../api/auth.api";
import { buildAuthHeaders } from "../../lib/authSessionStorage";

export type ManagedUser = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  role: AuthUserRole;
  clientId: string | null;
  locationIds: string[];
  locations: Array<{ id: string; name: string }>;
  isActive: boolean;
  twoFactorEnabled: boolean;
  twoFactorMethod: "email" | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateUserPayload = {
  name: string;
  email: string;
  password: string;
  role: AuthUserRole;
  clientId: string | null;
  locationIds: string[];
};

export type UpdateUserPayload = {
  name?: string;
  email?: string;
  role?: AuthUserRole;
  clientId?: string | null;
  locationIds?: string[];
  isActive?: boolean;
};

async function handleResponse<T>(response: Response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload && typeof payload.error === "string" ? payload.error : "No se pudo completar la solicitud.";
    throw new Error(message);
  }

  return payload as T;
}

export async function listUsers() {
  const response = await fetch("/api/users", {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
  const payload = await handleResponse<{ status: string; data: ManagedUser[] }>(response);
  return payload.data;
}

export async function createUser(payload: CreateUserPayload) {
  const response = await fetch("/api/users", {
    method: "POST",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await handleResponse<{ status: string; data: ManagedUser }>(response);
  return result.data;
}

export async function updateUser(userId: string, payload: UpdateUserPayload) {
  const response = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = await handleResponse<{ status: string; data: ManagedUser }>(response);
  return result.data;
}

export async function updateUserPassword(userId: string, password: string) {
  const response = await fetch(`/api/users/${encodeURIComponent(userId)}/password`, {
    method: "PATCH",
    headers: {
      ...buildAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password }),
  });
  const result = await handleResponse<{ status: string; data: ManagedUser }>(response);
  return result.data;
}
