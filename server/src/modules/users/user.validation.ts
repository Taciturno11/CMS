import type { AuthRole } from "../auth/auth.types";
import type { CreateUserPayload, UpdateUserPasswordPayload, UpdateUserPayload } from "./user.types";

const allowedRoles = new Set<AuthRole>(["admin_unitek", "usuario_cliente"]);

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
    throw badRequest("role debe ser admin_unitek o usuario_cliente.");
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
  if (role === "usuario_cliente" && !clientId) {
    throw badRequest("clientId es obligatorio para usuario_cliente.");
  }

  if (role === "admin_unitek" && clientId) {
    throw badRequest("admin_unitek debe tener clientId null.");
  }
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
