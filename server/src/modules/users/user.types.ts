import type { AuthRole } from "../auth/auth.types";

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  password_hash: string;
  role: AuthRole;
  client_id: string | null;
  is_active: boolean;
  two_factor_enabled: boolean;
  two_factor_method: "email" | null;
  two_factor_enabled_at: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PublicManagedUser = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  role: AuthRole;
  clientId: string | null;
  locationIds: string[];
  locations: Array<{ id: string; name: string }>;
  isActive: boolean;
  twoFactorEnabled: boolean;
  twoFactorMethod: "email" | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateUserPayload = {
  name: string;
  email: string;
  password: string;
  role: AuthRole;
  clientId: string | null;
  locationIds: string[];
};

export type UpdateUserPayload = {
  name?: string;
  email?: string;
  role?: AuthRole;
  clientId?: string | null;
  locationIds?: string[];
  isActive?: boolean;
};

export type UpdateUserPasswordPayload = {
  password: string;
};
