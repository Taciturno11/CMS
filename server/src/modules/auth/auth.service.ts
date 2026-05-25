import { serverEnv } from "../../config/env";
import { comparePassword, hashPassword } from "../../shared/auth/password";
import { signAuthToken } from "../../shared/auth/jwt";
import type { DatabaseConnection } from "../../database/database.types";
import type { LoginPayload, LoginResponse, PublicUser } from "./auth.types";
import { AuthRepository } from "./auth.repository";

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

    await this.authRepository.updateLastLoginAt(user.id);

    const publicUser = this.authRepository.toPublicUser(user);
    return {
      user: publicUser,
      token: signAuthToken({
        sub: user.id,
        userId: user.id,
        email: user.email,
        role: user.role,
        clientId: user.client_id,
      }),
    };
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
}

export async function ensureInitialAdminUser(database: DatabaseConnection) {
  const email = normalizeEmail(serverEnv.auth.initialAdminEmail);
  const password = serverEnv.auth.initialAdminPassword.trim();
  const name = serverEnv.auth.initialAdminName.trim() || "Administrador Unitek";

  if (!email) {
    throw badRequest("INITIAL_ADMIN_EMAIL es requerido.");
  }

  if (!password) {
    throw badRequest("INITIAL_ADMIN_PASSWORD es requerido.");
  }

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

export async function ensureDevelopmentClientUser(database: DatabaseConnection) {
  const clientName = normalizeText(serverEnv.auth.developmentClientName);
  const clientTaxId = normalizeText(serverEnv.auth.developmentClientTaxId) || null;
  const email = normalizeEmail(serverEnv.auth.developmentClientUserEmail);
  const password = serverEnv.auth.developmentClientUserPassword.trim();
  const name = normalizeText(serverEnv.auth.developmentClientUserName) || "Usuario Cliente";

  if (!clientName) {
    throw badRequest("DEV_CLIENT_NAME es requerido.");
  }

  if (!email) {
    throw badRequest("DEV_CLIENT_USER_EMAIL es requerido.");
  }

  if (!password) {
    throw badRequest("DEV_CLIENT_USER_PASSWORD es requerido.");
  }

  const authRepository = new AuthRepository(database);
  const existingClient = await authRepository.findClientByName(clientName);
  const client =
    existingClient
      ? await authRepository.updateClient(existingClient.id, {
          name: clientName,
          taxId: clientTaxId,
          status: "active",
        })
      : await authRepository.createClient({
          name: clientName,
          taxId: clientTaxId,
          status: "active",
        });

  if (!client) {
    throw new Error("No se pudo preparar el cliente de desarrollo.");
  }

  const existingUser = await authRepository.findUserByEmail(email);
  const passwordHash = await hashPassword(password);

  if (existingUser) {
    const updatedUser = await authRepository.updateUserCredentials(existingUser.id, {
      name,
      email,
      username: buildUsernameFromEmail(email),
      passwordHash,
      role: "usuario_cliente",
      clientId: client.id,
    });

    return updatedUser ? authRepository.toPublicUser(updatedUser) : null;
  }

  const createdUser = await authRepository.createUser({
    name,
    email,
    username: buildUsernameFromEmail(email),
    passwordHash,
    role: "usuario_cliente",
    clientId: client.id,
    isActive: true,
  });

  return createdUser ? authRepository.toPublicUser(createdUser) : null;
}

export function resolveFrontendRole(user: PublicUser) {
  return user.role === "usuario_cliente" ? "client" : "admin";
}
