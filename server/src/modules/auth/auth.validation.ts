import type { LoginPayload } from "./auth.types";

function badRequest(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 400;
  return error;
}

export function parseLoginPayload(payload: unknown): LoginPayload {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw badRequest("Payload invalido.");
  }

  const body = payload as { email?: unknown; password?: unknown };

  if (typeof body.email !== "string" || !body.email.trim()) {
    throw badRequest("email es requerido.");
  }

  if (typeof body.password !== "string" || !body.password.trim()) {
    throw badRequest("password es requerido.");
  }

  return {
    email: body.email.trim().toLowerCase(),
    password: body.password,
  };
}
