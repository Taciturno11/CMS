import type { CreateLocationPayload, LocationStatus, UpdateLocationPayload } from "./location.types";

const allowedStatuses = new Set<LocationStatus>(["active", "inactive"]);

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

function readStatus(value: unknown): LocationStatus | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (typeof value !== "string" || !allowedStatuses.has(value as LocationStatus)) {
    throw badRequest("status debe ser active o inactive.");
  }

  return value as LocationStatus;
}

export function validateCreateLocationPayload(body: unknown): CreateLocationPayload {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  return {
    clientId: readRequiredString(payload.clientId, "clientId"),
    name: readRequiredString(payload.name, "name"),
    address: readOptionalString(payload.address),
    status: readStatus(payload.status) ?? "active",
  };
}

export function validateUpdateLocationPayload(body: unknown): UpdateLocationPayload {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const nextPayload: UpdateLocationPayload = {};

  if ("name" in payload) {
    nextPayload.name = readRequiredString(payload.name, "name");
  }

  if ("address" in payload) {
    nextPayload.address = readOptionalString(payload.address);
  }

  if ("status" in payload) {
    nextPayload.status = readStatus(payload.status);
  }

  if (!Object.keys(nextPayload).length) {
    throw badRequest("No hay campos validos para actualizar.");
  }

  return nextPayload;
}
