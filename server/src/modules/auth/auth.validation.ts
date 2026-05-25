import type { DisableTwoFactorPayload, LoginPayload, ResendOtpPayload, VerifyOtpPayload } from "./auth.types";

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

export function parseVerifyOtpPayload(payload: unknown): VerifyOtpPayload {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw badRequest("Payload invalido.");
  }

  const body = payload as { challengeId?: unknown; code?: unknown };

  if (typeof body.challengeId !== "string" || !body.challengeId.trim()) {
    throw badRequest("challengeId es requerido.");
  }

  if (typeof body.code !== "string" || !body.code.trim()) {
    throw badRequest("code es requerido.");
  }

  return {
    challengeId: body.challengeId.trim(),
    code: body.code.trim(),
  };
}

export function parseResendOtpPayload(payload: unknown): ResendOtpPayload {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw badRequest("Payload invalido.");
  }

  const body = payload as { challengeId?: unknown };

  if (typeof body.challengeId !== "string" || !body.challengeId.trim()) {
    throw badRequest("challengeId es requerido.");
  }

  return {
    challengeId: body.challengeId.trim(),
  };
}

export function parseDisableTwoFactorPayload(payload: unknown): DisableTwoFactorPayload {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw badRequest("Payload invalido.");
  }

  const body = payload as { password?: unknown };

  if (typeof body.password !== "string" || !body.password.trim()) {
    throw badRequest("password es requerido.");
  }

  return {
    password: body.password,
  };
}
