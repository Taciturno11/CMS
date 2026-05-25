export const AUTH_TOKEN_STORAGE_KEY = "digital-signage-auth-token";
export const AUTH_USER_STORAGE_KEY = "digital-signage-auth-user";

export function readAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function buildAuthHeaders(headers: HeadersInit = {}) {
  const token = readAuthToken();
  if (!token) {
    return headers;
  }

  return {
    ...headers,
    Authorization: `Bearer ${token}`,
  };
}
