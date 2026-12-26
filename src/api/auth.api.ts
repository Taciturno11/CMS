export type AuthUserRole = "admin_unitek" | "usuario_cliente" | "operador_eventos";
export type FrontendAuthRole = "admin" | "client" | "events";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: AuthUserRole;
  clientId: string | null;
  twoFactorEnabled: boolean;
  twoFactorMethod: "email" | null;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginSuccessResponse = {
  user: AuthUser;
  token: string;
};

export type TwoFactorChallengeResponse = {
  requiresTwoFactor: true;
  challengeId: string;
  expiresInSeconds: number;
  resendAvailableInSeconds: number;
};

export type LoginResponse = LoginSuccessResponse | TwoFactorChallengeResponse;

export type VerifyOtpRequest = {
  challengeId: string;
  code: string;
};

export type DisableTwoFactorRequest = {
  password: string;
};

export class AuthApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseJson<T>(response: Response) {
  const text = await response.text();

  if (!text) {
    return null as T | null;
  }

  return JSON.parse(text) as T;
}

async function handleResponse<T>(response: Response) {
  const payload = await parseJson<T & { error?: string }>(response);

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "No se pudo completar la solicitud.";
    throw new AuthApiError(message, response.status);
  }

  return payload as T;
}

export function resolveFrontendRole(role: AuthUserRole): FrontendAuthRole {
  if (role === "operador_eventos") return "events";
  return role === "usuario_cliente" ? "client" : "admin";
}

export async function login(body: LoginRequest) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return handleResponse<LoginResponse>(response);
}

export async function me(token: string) {
  const response = await fetch("/api/auth/me", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  return handleResponse<{ user: AuthUser }>(response);
}

export async function logout(token: string) {
  const response = await fetch("/api/auth/logout", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return handleResponse<{ status: string }>(response);
}

export async function verifyLoginOtp(body: VerifyOtpRequest) {
  const response = await fetch("/api/auth/login/verify-otp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return handleResponse<LoginSuccessResponse>(response);
}

export async function resendLoginOtp(challengeId: string) {
  const response = await fetch("/api/auth/login/resend-otp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ challengeId }),
  });

  return handleResponse<TwoFactorChallengeResponse>(response);
}

export async function requestEnableTwoFactor(token: string) {
  const response = await fetch("/api/auth/me/2fa/request-enable", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return handleResponse<TwoFactorChallengeResponse>(response);
}

export async function confirmEnableTwoFactor(token: string, body: VerifyOtpRequest) {
  const response = await fetch("/api/auth/me/2fa/confirm-enable", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return handleResponse<{ user: AuthUser }>(response);
}

export async function disableTwoFactor(token: string, body: DisableTwoFactorRequest) {
  const response = await fetch("/api/auth/me/2fa/disable", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return handleResponse<{ user: AuthUser }>(response);
}
