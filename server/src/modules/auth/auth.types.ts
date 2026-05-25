export type AuthRole = "admin_unitek" | "usuario_cliente";

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  password_hash: string;
  role: AuthRole;
  client_id: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  clientId: string | null;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type AuthTokenPayload = {
  sub: string;
  userId: string;
  role: AuthRole;
  clientId: string | null;
  email: string;
};

export type AuthenticatedRequestUser = AuthTokenPayload;

export type LoginResponse = {
  user: PublicUser;
  token: string;
};
