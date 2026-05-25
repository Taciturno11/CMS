import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "../../database/database.types";
import type { ClientRecord, CreateClientPayload, PublicClient, UpdateClientPayload } from "./client.types";

export class ClientRepository {
  constructor(private readonly db: DatabaseConnection) {}

  toPublicClient(record: ClientRecord): PublicClient {
    return {
      id: record.id,
      name: record.name,
      taxId: record.tax_id,
      status: record.status,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    };
  }

  async listClients() {
    return this.db<ClientRecord>("clients").orderBy("created_at", "desc");
  }

  async findClientById(clientId: string) {
    return this.db<ClientRecord>("clients").where({ id: clientId }).first();
  }

  async createClient(payload: CreateClientPayload) {
    const now = new Date();
    const id = randomUUID();

    await this.db("clients").insert({
      id,
      name: payload.name,
      tax_id: payload.taxId || null,
      status: payload.status ?? "active",
      created_at: now,
      updated_at: now,
    });

    return this.findClientById(id);
  }

  async updateClient(clientId: string, payload: UpdateClientPayload) {
    const update: Record<string, unknown> = {
      updated_at: new Date(),
    };

    if (payload.name !== undefined) {
      update.name = payload.name;
    }

    if (payload.taxId !== undefined) {
      update.tax_id = payload.taxId || null;
    }

    if (payload.status !== undefined) {
      update.status = payload.status;
    }

    const updated = await this.db("clients").where({ id: clientId }).update(update);
    if (!updated) {
      return null;
    }

    return this.findClientById(clientId);
  }
}
