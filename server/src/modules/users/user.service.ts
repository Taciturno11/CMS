import { hashPassword } from "../../shared/auth/password";
import type { UserRepository } from "./user.repository";
import type { CreateUserPayload, UpdateUserPasswordPayload, UpdateUserPayload, UserRecord } from "./user.types";
import { validateResolvedRoleClientPair } from "./user.validation";

function badRequest(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 400;
  return error;
}

function conflict(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 409;
  return error;
}

function notFound(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 404;
  return error;
}

export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  async listUsers() {
    const users = await this.userRepository.listUsers();
    return {
      status: "ok",
      data: users.map((user) => this.userRepository.toPublicUser(user)),
    };
  }

  async createUser(payload: CreateUserPayload) {
    await this.ensureEmailIsAvailable(payload.email);
    await this.ensureClientRules(payload.role, payload.clientId);

    const user = await this.userRepository.createUser({
      ...payload,
      passwordHash: await hashPassword(payload.password),
    });

    if (!user) {
      throw new Error("No se pudo crear el usuario.");
    }

    return {
      status: "ok",
      data: this.userRepository.toPublicUser(user),
    };
  }

  async getUser(userId: string) {
    const user = await this.findUserOrFail(userId);
    return {
      status: "ok",
      data: this.userRepository.toPublicUser(user),
    };
  }

  async updateUser(userId: string, payload: UpdateUserPayload) {
    const currentUser = await this.findUserOrFail(userId);
    const nextEmail = payload.email ?? currentUser.email;
    const nextRole = payload.role ?? currentUser.role;
    const nextClientId = payload.role === "admin_unitek" ? null : payload.clientId !== undefined ? payload.clientId : currentUser.client_id;

    if (nextEmail !== currentUser.email) {
      await this.ensureEmailIsAvailable(nextEmail, userId);
    }

    await this.ensureClientRules(nextRole, nextClientId);

    const user = await this.userRepository.updateUser(userId, {
      ...payload,
      clientId: nextClientId,
    });

    if (!user) {
      throw notFound("Usuario no encontrado.");
    }

    return {
      status: "ok",
      data: this.userRepository.toPublicUser(user),
    };
  }

  async updateUserPassword(userId: string, payload: UpdateUserPasswordPayload) {
    await this.findUserOrFail(userId);
    const user = await this.userRepository.updateUserPassword(userId, await hashPassword(payload.password));

    if (!user) {
      throw notFound("Usuario no encontrado.");
    }

    return {
      status: "ok",
      data: this.userRepository.toPublicUser(user),
    };
  }

  private async findUserOrFail(userId: string): Promise<UserRecord> {
    const user = await this.userRepository.findUserById(userId);
    if (!user) {
      throw notFound("Usuario no encontrado.");
    }

    return user;
  }

  private async ensureEmailIsAvailable(email: string, ignoredUserId?: string) {
    const existing = await this.userRepository.findUserByEmail(email);
    if (existing && existing.id !== ignoredUserId) {
      throw conflict("El email ya esta registrado.");
    }
  }

  private async ensureClientRules(role: UserRecord["role"], clientId: string | null) {
    validateResolvedRoleClientPair(role, clientId);

    if (role === "usuario_cliente") {
      if (!clientId) {
        throw badRequest("clientId es obligatorio para usuario_cliente.");
      }

      const clientExists = await this.userRepository.clientExists(clientId);
      if (!clientExists) {
        throw badRequest("clientId no existe.");
      }
    }
  }
}
