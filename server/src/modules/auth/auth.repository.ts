import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "../../database/database.types";
import type { AuthRole, PublicUser, UserRecord } from "./auth.types";

type ClientRecord = {
  id: string;
  name: string;
  tax_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type CreateUserInput = {
  name: string;
  email: string;
  username: string;
  passwordHash: string;
  role: AuthRole;
  clientId: string | null;
  isActive?: boolean;
};

type UpsertClientInput = {
  name: string;
  taxId: string | null;
  status?: string;
};

export class AuthRepository {
  constructor(private readonly db: DatabaseConnection) {}

  async findUserByEmail(email: string) {
    return this.db<UserRecord>("users")
      .whereRaw("LOWER(email) = ?", [email.trim().toLowerCase()])
      .first();
  }

  async findActiveUserById(id: string) {
    return this.db<UserRecord>("users")
      .where({ id, is_active: true })
      .first();
  }

  async findClientByName(name: string) {
    return this.db<ClientRecord>("clients")
      .whereRaw("LOWER(name) = ?", [name.trim().toLowerCase()])
      .first();
  }

  async createClient(input: UpsertClientInput) {
    const now = new Date();
    const record = {
      id: randomUUID(),
      name: input.name,
      tax_id: input.taxId,
      status: input.status ?? "active",
      created_at: now,
      updated_at: now,
    };

    await this.db("clients").insert(record);
    return this.db<ClientRecord>("clients").where({ id: record.id }).first();
  }

  async updateClient(clientId: string, input: UpsertClientInput) {
    const now = new Date();
    await this.db("clients").where({ id: clientId }).update({
      name: input.name,
      tax_id: input.taxId,
      status: input.status ?? "active",
      updated_at: now,
    });

    return this.db<ClientRecord>("clients").where({ id: clientId }).first();
  }

  async updateLastLoginAt(id: string) {
    const now = new Date();
    await this.db("users").where({ id }).update({
      last_login_at: now,
      updated_at: now,
    });
  }

  async createUser(input: CreateUserInput) {
    const now = new Date();
    const record = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      username: input.username,
      password_hash: input.passwordHash,
      role: input.role,
      client_id: input.clientId,
      is_active: input.isActive ?? true,
      last_login_at: null,
      created_at: now,
      updated_at: now,
    };

    await this.db("users").insert(record);
    return this.findActiveUserById(record.id);
  }

  async updateUserCredentials(
    userId: string,
    input: Pick<CreateUserInput, "name" | "email" | "username" | "passwordHash" | "role" | "clientId">,
  ) {
    const now = new Date();
    await this.db("users").where({ id: userId }).update({
      name: input.name,
      email: input.email,
      username: input.username,
      password_hash: input.passwordHash,
      role: input.role,
      client_id: input.clientId,
      is_active: true,
      updated_at: now,
    });

    return this.findActiveUserById(userId);
  }

  toPublicUser(user: Pick<UserRecord, "id" | "name" | "email" | "role" | "client_id">): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      clientId: user.client_id,
    };
  }
}
