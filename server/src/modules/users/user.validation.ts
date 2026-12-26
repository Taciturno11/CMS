import type { AuthRole } from "../auth/auth.types";
import type { CreateUserPayload, UpdateUserPasswordPayload, UpdateUserPayload } from "./user.types";

const allowedRoles = new Set<AuthRole>(["admin_unitek", "usuario_cliente", "operador_eventos"]);

function badRequest(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 400;
  return error;
}

function readRequiredString(value: unknown, fieldName: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw badRequest(`${fieldName} es obligatorio.`);
  }

  return value.trim();
}

function readOptionalString(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") {
    throw badRequest("El campo debe ser texto.");
  }

  return value.trim();
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function readRole(value: unknown): AuthRole {
  if (typeof value !== "string" || !allowedRoles.has(value as AuthRole)) {
    throw badRequest("role debe ser admin_unitek, usuario_cliente u operador_eventos.");
  }

  return value as AuthRole;
}

function readOptionalRole(value: unknown): AuthRole | undefined {
  if (value === undefined) return undefined;
  return readRole(value);
}

function readOptionalBoolean(value: unknown) {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    throw badRequest("isActive debe ser boolean.");
  }

  return value;
}

function validateRoleClientPair(role: AuthRole, clientId: string | null | undefined) {
  if ((role === "usuario_cliente" || role === "operador_eventos") && !clientId) {
    throw badRequest("clientId es obligatorio para usuarios de cliente.");
  }

  if (role === "admin_unitek" && clientId) {
    throw badRequest("admin_unitek debe tener clientId null.");
  }
}

function readLocationIds(value: unknown, required: boolean) {
  if (value === undefined && !required) return undefined;
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string" && item.trim())) {
    throw badRequest("locationIds debe ser un array de IDs.");
  }

  const normalized = value.map((item) => String(item).trim());
  if (new Set(normalized).size !== normalized.length) {
    throw badRequest("locationIds no debe contener duplicados.");
  }
  if (required && normalized.length === 0) {
    throw badRequest("operador_eventos requiere al menos una sede.");
  }

  return normalized;
}

export function validateCreateUserPayload(body: unknown): CreateUserPayload {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const role = readRole(payload.role);
  const clientId = readOptionalString(payload.clientId) ?? null;
  validateRoleClientPair(role, clientId);

  return {
    name: readRequiredString(payload.name, "name"),
    email: normalizeEmail(readRequiredString(payload.email, "email")),
    password: readRequiredString(payload.password, "password"),
    role,
    clientId: role === "admin_unitek" ? null : clientId,
    locationIds: readLocationIds(payload.locationIds, role === "operador_eventos") ?? [],
  };
}

export function validateUpdateUserPayload(body: unknown): UpdateUserPayload {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const nextPayload: UpdateUserPayload = {};

  if ("name" in payload) {
    nextPayload.name = readRequiredString(payload.name, "name");
  }

  if ("email" in payload) {
    nextPayload.email = normalizeEmail(readRequiredString(payload.email, "email"));
  }

  if ("role" in payload) {
    nextPayload.role = readOptionalRole(payload.role);
  }

  if ("clientId" in payload) {
    nextPayload.clientId = readOptionalString(payload.clientId) ?? null;
  }

  if ("locationIds" in payload) {
    nextPayload.locationIds = readLocationIds(payload.locationIds, false);
  }

  if ("isActive" in payload) {
    nextPayload.isActive = readOptionalBoolean(payload.isActive);
  }

  if (!Object.keys(nextPayload).length) {
    throw badRequest("No hay campos validos para actualizar.");
  }

  return nextPayload;
}

export function validateUpdateUserPasswordPayload(body: unknown): UpdateUserPasswordPayload {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    password: readRequiredString(payload.password, "password"),
  };
}

export function validateResolvedRoleClientPair(role: AuthRole, clientId: string | null) {
  validateRoleClientPair(role, clientId);
}
