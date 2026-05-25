import { useEffect, useMemo, useState } from "react";
import * as authApi from "../api/auth.api";
import { AUTH_TOKEN_STORAGE_KEY, AUTH_USER_STORAGE_KEY } from "../lib/authSessionStorage";

export type AuthRole = authApi.FrontendAuthRole;
export type AuthSessionUser = authApi.AuthUser;

type AuthStatus = "loading" | "guest" | "authenticated";

type LoginInput = {
  email: string;
  password: string;
};

function readStoredToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readStoredUser() {
  try {
    const value = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    return value ? (JSON.parse(value) as AuthSessionUser) : null;
  } catch {
    return null;
  }
}

function persistSession(token: string, user: AuthSessionUser) {
  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
}

function clearStoredSession() {
  window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
}

export default function useAuthSession() {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<AuthSessionUser | null>(() => readStoredUser());
  const [status, setStatus] = useState<AuthStatus>(() => (readStoredToken() ? "loading" : "guest"));

  useEffect(() => {
    let cancelled = false;

    async function validateStoredSession() {
      if (!token) {
        setStatus("guest");
        setUser(null);
        return;
      }

      setStatus("loading");

      try {
        const response = await authApi.me(token);
        if (cancelled) return;

        setUser(response.user);
        persistSession(token, response.user);
        setStatus("authenticated");
      } catch {
        if (cancelled) return;

        clearStoredSession();
        setToken(null);
        setUser(null);
        setStatus("guest");
      }
    }

    void validateStoredSession();

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function login(credentials: LoginInput) {
    const response = await authApi.login(credentials);
    if ("token" in response) {
      persistSession(response.token, response.user);
      setToken(response.token);
      setUser(response.user);
      setStatus("authenticated");
    }

    return response;
  }

  async function verifyLoginOtp(challengeId: string, code: string) {
    const response = await authApi.verifyLoginOtp({ challengeId, code });
    persistSession(response.token, response.user);
    setToken(response.token);
    setUser(response.user);
    setStatus("authenticated");
    return response;
  }

  async function requestEnableTwoFactor() {
    if (!token) {
      throw new Error("No autorizado.");
    }

    return authApi.requestEnableTwoFactor(token);
  }

  async function confirmEnableTwoFactor(challengeId: string, code: string) {
    if (!token) {
      throw new Error("No autorizado.");
    }

    const response = await authApi.confirmEnableTwoFactor(token, { challengeId, code });
    setUser(response.user);
    persistSession(token, response.user);
    return response;
  }

  async function disableTwoFactor(password: string) {
    if (!token) {
      throw new Error("No autorizado.");
    }

    const response = await authApi.disableTwoFactor(token, { password });
    setUser(response.user);
    persistSession(token, response.user);
    return response;
  }

  function logout() {
    const currentToken = token;

    clearStoredSession();
    setToken(null);
    setUser(null);
    setStatus("guest");

    if (currentToken) {
      void authApi.logout(currentToken).catch(() => undefined);
    }
  }

  const authRole = useMemo<AuthRole>(() => {
    if (!user) return "admin";
    return authApi.resolveFrontendRole(user.role);
  }, [user]);

  return {
    token,
    user,
    authRole,
    isAuthenticated: status === "authenticated" && Boolean(token) && Boolean(user),
    isLoading: status === "loading",
    login,
    verifyLoginOtp,
    resendLoginOtp: authApi.resendLoginOtp,
    requestEnableTwoFactor,
    confirmEnableTwoFactor,
    disableTwoFactor,
    logout,
  };
}
