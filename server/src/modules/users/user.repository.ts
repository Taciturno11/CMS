import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "../../database/database.types";
import type { ClientRecord } from "../clients/client.types";
import type { CreateUserPayload, PublicManagedUser, UpdateUserPayload, UserRecord } from "./user.types";

type CreateUserRecordInput = CreateUserPayload & {
  passwordHash: string;
};

export class UserRepository {
  constructor(private readonly db: DatabaseConnection) {}

  toPublicUser(record: UserRecord): PublicManagedUser {
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      username: record.username,
      role: record.role,
      clientId: record.client_id,
      isActive: record.is_active,
      twoFactorEnabled: Boolean(record.two_factor_enabled),
      twoFactorMethod: record.two_factor_method,
      lastLoginAt: record.last_login_at,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    };
  }

  async listUsers() {
    return this.db<UserRecord>("users").orderBy("created_at", "desc");
  }

  async findUserById(userId: string) {
    return this.db<UserRecord>("users").where({ id: userId }).first();
  }

  async findUserByEmail(email: string) {
    return this.db<UserRecord>("users")
      .whereRaw("LOWER(email) = ?", [email.trim().toLowerCase()])
      .first();
  }

  async clientExists(clientId: string) {
    const client = await this.db<ClientRecord>("clients").where({ id: clientId }).first();
    return Boolean(client);
  }

  async createUser(payload: CreateUserRecordInput) {
    const now = new Date();
    const id = randomUUID();

    await this.db("users").insert({
      id,
      name: payload.name,
      email: payload.email,
      username: payload.email,
      password_hash: payload.passwordHash,
      role: payload.role,
      client_id: payload.clientId,
      is_active: true,
      two_factor_enabled: false,
      two_factor_method: null,
      two_factor_enabled_at: null,
      last_login_at: null,
      created_at: now,
      updated_at: now,
    });

    return this.findUserById(id);
  }

  async updateUser(userId: string, payload: UpdateUserPayload) {
    const update: Record<string, unknown> = {
      updated_at: new Date(),
    };

    if (payload.name !== undefined) update.name = payload.name;
    if (payload.email !== undefined) {
      update.email = payload.email;
      update.username = payload.email;
    }
    if (payload.role !== undefined) update.role = payload.role;
    if (payload.clientId !== undefined) update.client_id = payload.clientId;
    if (payload.isActive !== undefined) update.is_active = payload.isActive;

    const updated = await this.db("users").where({ id: userId }).update(update);
    if (!updated) {
      return null;
    }

    return this.findUserById(userId);
  }

  async updateUserPassword(userId: string, passwordHash: string) {
    const updated = await this.db("users").where({ id: userId }).update({
      password_hash: passwordHash,
      updated_at: new Date(),
    });

    if (!updated) {
      return null;
    }

    return this.findUserById(userId);
  }
}
