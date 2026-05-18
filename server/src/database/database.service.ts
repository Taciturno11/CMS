import { serverEnv } from "../config/env";
import { createDatabaseConnection } from "./database.client";
import { runDatabaseMigrations } from "./database.migrations";
import type { DatabaseConnection } from "./database.types";

export class DatabaseService {
  private connection: DatabaseConnection | null = null;

  get db() {
    if (!this.connection) {
      throw new Error("Base de datos no inicializada.");
    }

    return this.connection;
  }

  async connect() {
    this.connection = createDatabaseConnection();
    await this.db.raw("select 1");
    await runDatabaseMigrations(this.db);
  }

  async close() {
    if (this.connection) {
      await this.connection.destroy();
      this.connection = null;
    }
  }

  async getHealth() {
    await this.db.raw("select 1");

    return {
      status: "ok",
      database: {
        client: serverEnv.database.client,
        connected: true,
      },
    };
  }
}
