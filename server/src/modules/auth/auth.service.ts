import { randomUUID } from "node:crypto";
import { comparePassword, hashPassword } from "../../shared/auth/password";
import { signAuthToken } from "../../shared/auth/jwt";
import type { DatabaseConnection } from "../../database/database.types";
import type { DisableTwoFactorPayload, LoginPayload, LoginResponse, OtpChallengeRecord, OtpPurpose, PublicUser, VerifyOtpPayload } from "./auth.types";
import { AuthRepository } from "./auth.repository";
import { buildOtpExpirationDate, generateOtpCode, getOtpMaxAttempts, getOtpResendCooldownSeconds, getOtpTtlSeconds, hashOtpCode, verifyOtpCode } from "./auth.otp";
import { sendOtpEmail } from "./auth.mailer";

function unauthorized() {
  const error = new Error("Credenciales invalidas.") as Error & { status: number };
  error.status = 401;
  return error;
}

function badRequest(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 400;
  return error;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizeText(value: string) {
  return value.trim();
}

function buildUsernameFromEmail(email: string) {
  return normalizeEmail(email);
}

function forbidden(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 403;
  return error;
}

function normalizeOtpChallengeResponse(challenge: OtpChallengeRecord) {
  return {
    requiresTwoFactor: true as const,
    challengeId: challenge.id,
    expiresInSeconds: Math.max(1, Math.floor((new Date(challenge.expires_at).getTime() - Date.now()) / 1000)),
    resendAvailableInSeconds: getOtpResendCooldownSeconds(),
  };
}

function buildSignedLoginResponse(authRepository: AuthRepository, user: PublicUser & { id: string; role: PublicUser["role"]; email: string; clientId: string | null }) {
  return {
    user,
    token: signAuthToken({
      sub: user.id,
      userId: user.id,
      email: user.email,
      role: user.role,
      clientId: user.clientId,
    }),
  };
}

async function sendOtpOrFail(input: { to: string; code: string; purpose: OtpPurpose }) {
  try {
    await sendOtpEmail(input);
  } catch {
    const error = new Error("No se pudo enviar el codigo de verificacion.") as Error & { status: number };
    error.status = 500;
    throw error;
  }
}

export class AuthService {
  constructor(private readonly authRepository: AuthRepository) {}

  async login(payload: LoginPayload): Promise<LoginResponse> {
    const user = await this.authRepository.findUserByEmail(payload.email);

    if (!user || !user.is_active) {
      throw unauthorized();
    }

    const passwordMatches = await comparePassword(payload.password, user.password_hash);
    if (!passwordMatches) {
      throw unauthorized();
    }

    const publicUser = this.authRepository.toPublicUser(user);
    if (!user.two_factor_enabled) {
      await this.authRepository.updateLastLoginAt(user.id);
      return buildSignedLoginResponse(this.authRepository, publicUser);
    }

    const code = generateOtpCode();
    const challenge = await this.authRepository.createOtpChallenge({
      userId: user.id,
      email: user.email,
      purpose: "LOGIN_2FA",
      codeHash: hashOtpCode(code),
      expiresAt: buildOtpExpirationDate(),
      ipAddress: null,
      userAgent: null,
    });

    if (!challenge) {
      throw new Error("No se pudo iniciar el desafio de verificacion.");
    }

    await sendOtpOrFail({
      to: user.email,
      code,
      purpose: "LOGIN_2FA",
    });

    return normalizeOtpChallengeResponse(challenge);
  }

  async me(userId: string) {
    const user = await this.authRepository.findActiveUserById(userId);
    if (!user) {
      const error = new Error("Usuario no encontrado.") as Error & { status: number };
      error.status = 404;
      throw error;
    }

    return this.authRepository.toPublicUser(user);
  }

  async logout() {
    return {
      status: "ok",
    };
  }

  async verifyLoginOtp(payload: VerifyOtpPayload) {
    const { challenge, user } = await this.validateOtpChallenge({
      payload,
      purpose: "LOGIN_2FA",
    });

    await this.authRepository.markOtpChallengeConsumed(challenge.id);
    await this.authRepository.updateLastLoginAt(user.id);

    return buildSignedLoginResponse(this.authRepository, this.authRepository.toPublicUser(user));
  }

  async resendLoginOtp(challengeId: string) {
    const challenge = await this.authRepository.findOtpChallengeById(challengeId);
    if (!challenge || challenge.purpose !== "LOGIN_2FA") {
      throw badRequest("No se pudo reenviar el codigo.");
    }

    this.ensureChallengeIsReusable(challenge);
    this.ensureCooldownSatisfied(challenge);

    const code = generateOtpCode();
    const refreshedChallenge = await this.authRepository.refreshOtpChallenge(challenge.id, {
      codeHash: hashOtpCode(code),
      expiresAt: buildOtpExpirationDate(),
      ipAddress: challenge.ip_address,
      userAgent: challenge.user_agent,
    });

    if (!refreshedChallenge) {
      throw new Error("No se pudo refrescar el desafio OTP.");
    }

    await sendOtpOrFail({
      to: challenge.email,
      code,
      purpose: "LOGIN_2FA",
    });

    return normalizeOtpChallengeResponse(refreshedChallenge);
  }

  async requestEnableTwoFactor(userId: string) {
    const user = await this.authRepository.findActiveUserById(userId);
    if (!user) {
      throw unauthorized();
    }

    if (user.two_factor_enabled) {
      throw badRequest("La verificacion en dos pasos ya esta activa.");
    }

    const code = generateOtpCode();
    const challenge = await this.authRepository.createOtpChallenge({
      userId: user.id,
      email: user.email,
      purpose: "ENABLE_2FA",
      codeHash: hashOtpCode(code),
      expiresAt: buildOtpExpirationDate(),
      ipAddress: null,
      userAgent: null,
    });

    if (!challenge) {
      throw new Error("No se pudo generar el desafio de activacion.");
    }

    await sendOtpOrFail({
      to: user.email,
      code,
      purpose: "ENABLE_2FA",
    });

    return normalizeOtpChallengeResponse(challenge);
  }

  async confirmEnableTwoFactor(userId: string, payload: VerifyOtpPayload) {
    const { challenge, user } = await this.validateOtpChallenge({
      payload,
      purpose: "ENABLE_2FA",
      expectedUserId: userId,
    });

    await this.authRepository.markOtpChallengeConsumed(challenge.id);
    const updatedUser = await this.authRepository.updateTwoFactorSettings(user.id, {
      enabled: true,
      method: "email",
      enabledAt: new Date(),
    });

    if (!updatedUser) {
      throw new Error("No se pudo activar la verificacion en dos pasos.");
    }

    return { user: this.authRepository.toPublicUser(updatedUser) };
  }

  async disableTwoFactor(userId: string, payload: DisableTwoFactorPayload) {
    const user = await this.authRepository.findActiveUserById(userId);
    if (!user) {
      throw unauthorized();
    }

    const passwordMatches = await comparePassword(payload.password, user.password_hash);
    if (!passwordMatches) {
      throw unauthorized();
    }

    const updatedUser = await this.authRepository.updateTwoFactorSettings(user.id, {
      enabled: false,
      method: null,
      enabledAt: null,
    });

    if (!updatedUser) {
      throw new Error("No se pudo desactivar la verificacion en dos pasos.");
    }

    return { user: this.authRepository.toPublicUser(updatedUser) };
  }

  private async validateOtpChallenge({
    payload,
    purpose,
    expectedUserId = null,
  }: {
    payload: VerifyOtpPayload;
    purpose: OtpPurpose;
    expectedUserId?: string | null;
  }) {
    const challenge = await this.authRepository.findOtpChallengeById(payload.challengeId);
    if (!challenge || challenge.purpose !== purpose) {
      throw unauthorized();
    }

    const user = await this.authRepository.findActiveUserById(challenge.user_id);
    if (!user) {
      throw unauthorized();
    }

    if (expectedUserId && user.id !== expectedUserId) {
      throw forbidden("Permisos insuficientes.");
    }

    this.ensureChallengeIsReusable(challenge);

    if (challenge.attempts_count >= getOtpMaxAttempts()) {
      throw unauthorized();
    }

    const codeMatches = verifyOtpCode(payload.code, challenge.code_hash);
    if (!codeMatches) {
      const updatedChallenge = await this.authRepository.incrementOtpAttempts(challenge.id);
      if (updatedChallenge && updatedChallenge.attempts_count >= getOtpMaxAttempts()) {
        throw unauthorized();
      }

      throw unauthorized();
    }

    return { challenge, user };
  }

  private ensureChallengeIsReusable(challenge: OtpChallengeRecord) {
    if (challenge.consumed_at) {
      throw unauthorized();
    }

    if (new Date(challenge.expires_at).getTime() <= Date.now()) {
      throw unauthorized();
    }
  }

  private ensureCooldownSatisfied(challenge: OtpChallengeRecord) {
    const cooldownSeconds = getOtpResendCooldownSeconds();
    if (!cooldownSeconds || !challenge.last_sent_at) {
      return;
    }

    const lastSentAt = new Date(challenge.last_sent_at).getTime();
    const remainingMs = cooldownSeconds * 1000 - (Date.now() - lastSentAt);
    if (remainingMs > 0) {
      throw badRequest("Debes esperar antes de reenviar el codigo.");
    }
  }
}

export async function ensureInitialAdminUser(
  database: DatabaseConnection,
  input: {
    email: string;
    password: string;
    name?: string;
  },
) {
  const email = normalizeEmail(input.email);
  const password = input.password.trim();
  const name = normalizeText(input.name ?? "") || "Administrador Unitek";
  const authRepository = new AuthRepository(database);
  const existing = await authRepository.findUserByEmail(email);
  const passwordHash = await hashPassword(password);

  if (existing) {
    const updatedUser = await authRepository.updateUserCredentials(existing.id, {
      name,
      email,
      username: buildUsernameFromEmail(email),
      passwordHash,
      role: "admin_unitek",
      clientId: null,
    });

    return updatedUser ? authRepository.toPublicUser(updatedUser) : null;
  }

  const createdUser = await authRepository.createUser({
    name,
    email,
    username: buildUsernameFromEmail(email),
    passwordHash,
    role: "admin_unitek",
    clientId: null,
    isActive: true,
  });

  return createdUser ? authRepository.toPublicUser(createdUser) : null;
}

export function resolveFrontendRole(user: PublicUser) {
  if (user.role === "operador_eventos") return "events";
  return user.role === "usuario_cliente" ? "client" : "admin";
}
