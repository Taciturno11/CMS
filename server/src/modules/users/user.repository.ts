import { randomUUID } from "node:crypto";
import type { Knex } from "knex";
import type { DatabaseConnection } from "../../database/database.types";
import type { ClientRecord } from "../clients/client.types";
import type { CreateUserPayload, PublicManagedUser, UpdateUserPayload, UserRecord } from "./user.types";

type CreateUserRecordInput = CreateUserPayload & {
  passwordHash: string;
};

export class UserRepository {
  constructor(private readonly db: DatabaseConnection) {}

  async toPublicUser(record: UserRecord): Promise<PublicManagedUser> {
    const locations = await this.getUserLocations(record.id);
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      username: record.username,
      role: record.role,
      clientId: record.client_id,
      locationIds: locations.map((location) => location.id),
      locations,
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

  async getUserLocationIds(userId: string) {
    const rows = await this.db<{ location_id: string }>("user_locations").select("location_id").where({ user_id: userId });
    return rows.map((row) => row.location_id);
  }

  async getUserLocations(userId: string) {
    return this.db<{ id: string; name: string }>("locations")
      .select("locations.id", "locations.name")
      .join("user_locations", "user_locations.location_id", "locations.id")
      .where("user_locations.user_id", userId)
      .orderBy("locations.name", "asc");
  }

  async findLocationsByIds(locationIds: string[]) {
    if (!locationIds.length) return [];
    return this.db<{ id: string; client_id: string; name: string }>("locations")
      .select("id", "client_id", "name")
      .whereIn("id", locationIds);
  }

  async userHasLocationAccess(userId: string, locationId: string) {
    const row = await this.db("user_locations").where({ user_id: userId, location_id: locationId }).first();
    return Boolean(row);
  }

  async replaceUserLocations(userId: string, locationIds: string[], trx: Knex.Transaction) {
    await trx("user_locations").where({ user_id: userId }).del();
    if (!locationIds.length) return;
    const now = new Date();
    await trx("user_locations").insert(
      locationIds.map((locationId) => ({
        id: randomUUID(),
        user_id: userId,
        location_id: locationId,
        created_at: now,
        updated_at: now,
      })),
    );
  }

  async deleteUserLocations(userId: string, trx: Knex.Transaction) {
    await trx("user_locations").where({ user_id: userId }).del();
  }

  async createUser(payload: CreateUserRecordInput) {
    const now = new Date();
    const id = randomUUID();

    await this.db.transaction(async (trx) => {
      await trx("users").insert({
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
      await this.replaceUserLocations(id, payload.role === "operador_eventos" ? payload.locationIds : [], trx);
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

    const updated = await this.db.transaction(async (trx) => {
      const count = await trx("users").where({ id: userId }).update(update);
      if (!count) return 0;
      if (payload.role !== undefined || payload.locationIds !== undefined || payload.clientId !== undefined) {
        await this.replaceUserLocations(userId, payload.role === "operador_eventos" ? payload.locationIds ?? [] : [], trx);
      }
      return count;
    });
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
