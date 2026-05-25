import type { ClientStatus, CreateClientPayload, UpdateClientPayload } from "./client.types";

const allowedStatuses = new Set<ClientStatus>(["active", "inactive"]);

function badRequest(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 400;
  return error;
}

function readOptionalString(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") {
    throw badRequest("El campo debe ser texto.");
  }

  return value.trim();
}

function readRequiredString(value: unknown, fieldName: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw badRequest(`${fieldName} es obligatorio.`);
  }

  return value.trim();
}

function readStatus(value: unknown): ClientStatus | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (typeof value !== "string" || !allowedStatuses.has(value as ClientStatus)) {
    throw badRequest("status debe ser active o inactive.");
  }

  return value as ClientStatus;
}

export function validateCreateClientPayload(body: unknown): CreateClientPayload {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  return {
    name: readRequiredString(payload.name, "name"),
    taxId: readOptionalString(payload.taxId),
    status: readStatus(payload.status) ?? "active",
  };
}

export function validateUpdateClientPayload(body: unknown): UpdateClientPayload {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const nextPayload: UpdateClientPayload = {};

  if ("name" in payload) {
    nextPayload.name = readRequiredString(payload.name, "name");
  }

  if ("taxId" in payload) {
    nextPayload.taxId = readOptionalString(payload.taxId);
  }

  if ("status" in payload) {
    nextPayload.status = readStatus(payload.status);
  }

  if (!Object.keys(nextPayload).length) {
    throw badRequest("No hay campos validos para actualizar.");
  }

  return nextPayload;
}
