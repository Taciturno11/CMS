export type AuthRole = "admin_unitek" | "usuario_cliente" | "operador_eventos";
export type TwoFactorMethod = "email";
export type OtpPurpose = "LOGIN_2FA" | "ENABLE_2FA";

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
  two_factor_method: TwoFactorMethod | null;
  two_factor_enabled_at: string | null;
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
  twoFactorEnabled: boolean;
  twoFactorMethod: TwoFactorMethod | null;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type VerifyOtpPayload = {
  challengeId: string;
  code: string;
};

export type ResendOtpPayload = {
  challengeId: string;
};

export type DisableTwoFactorPayload = {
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

export type LoginSuccessResponse = {
  user: PublicUser;
  token: string;
};

export type TwoFactorChallengeResponse = {
  requiresTwoFactor: true;
  challengeId: string;
  expiresInSeconds: number;
  resendAvailableInSeconds: number;
};

export type LoginResponse = LoginSuccessResponse | TwoFactorChallengeResponse;

export type OtpChallengeRecord = {
  id: string;
  user_id: string;
  email: string;
  purpose: OtpPurpose;
  code_hash: string;
  expires_at: string;
  consumed_at: string | null;
  attempts_count: number;
  resend_count: number;
  last_sent_at: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  updated_at: string;
};
