import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "../../database/database.types";
import type { ClientRecord } from "../clients/client.types";
import type { CreateLocationPayload, LocationRecord, PublicLocation, UpdateLocationPayload } from "./location.types";

export class LocationRepository {
  constructor(private readonly db: DatabaseConnection) {}

  toPublicLocation(record: LocationRecord): PublicLocation {
    return {
      id: record.id,
      clientId: record.client_id,
      name: record.name,
      address: record.address,
      status: record.status,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    };
  }

  async clientExists(clientId: string) {
    const client = await this.db<ClientRecord>("clients").where({ id: clientId }).first();
    return Boolean(client);
  }

  async listLocations(clientId?: string) {
    const query = this.db<LocationRecord>("locations").orderBy("created_at", "desc");
    if (clientId) {
      query.where({ client_id: clientId });
    }

    return query;
  }

  async listLocationsByUserId(userId: string) {
    return this.db<LocationRecord>("locations")
      .select("locations.*")
      .join("user_locations", "user_locations.location_id", "locations.id")
      .where("user_locations.user_id", userId)
      .orderBy("locations.created_at", "desc");
  }

  async userHasLocationAccess(userId: string, locationId: string) {
    const row = await this.db("user_locations").where({ user_id: userId, location_id: locationId }).first();
    return Boolean(row);
  }

  async findLocationById(locationId: string) {
    return this.db<LocationRecord>("locations").where({ id: locationId }).first();
  }

  async createLocation(payload: CreateLocationPayload) {
    const now = new Date();
    const id = randomUUID();

    await this.db("locations").insert({
      id,
      client_id: payload.clientId,
      name: payload.name,
      address: payload.address || null,
      status: payload.status ?? "active",
      created_at: now,
      updated_at: now,
    });

    return this.findLocationById(id);
  }

  async updateLocation(locationId: string, payload: UpdateLocationPayload) {
    const update: Record<string, unknown> = {
      updated_at: new Date(),
    };

    if (payload.name !== undefined) {
      update.name = payload.name;
    }

    if (payload.address !== undefined) {
      update.address = payload.address || null;
    }

    if (payload.status !== undefined) {
      update.status = payload.status;
    }

    const updated = await this.db("locations").where({ id: locationId }).update(update);
    if (!updated) {
      return null;
    }

    return this.findLocationById(locationId);
  }
}
