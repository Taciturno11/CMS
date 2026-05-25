export type AuthUserRole = "admin_unitek" | "usuario_cliente";
export type FrontendAuthRole = "admin" | "client";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: AuthUserRole;
  clientId: string | null;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginResponse = {
  user: AuthUser;
  token: string;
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
