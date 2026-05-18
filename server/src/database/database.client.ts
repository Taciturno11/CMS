import path from "node:path";
import knex, { type Knex } from "knex";
import { serverEnv, type DatabaseClient } from "../config/env";

function resolveSqliteFilename(databaseUrl: string) {
  if (databaseUrl.startsWith("file:")) {
    return path.resolve(serverEnv.rootDir, databaseUrl.replace(/^file:/, ""));
  }

  if (path.isAbsolute(databaseUrl)) {
    return databaseUrl;
  }

  return path.resolve(serverEnv.rootDir, databaseUrl);
}

function createConnectionConfig(client: DatabaseClient, url: string): Knex.Config {
  if (client === "sqlite") {
    return {
      client: "sqlite3",
      connection: {
        filename: resolveSqliteFilename(url),
      },
      useNullAsDefault: true,
      pool: {
        min: 1,
        max: 1,
      },
    };
  }

  if (client === "postgres") {
    return {
      client: "pg",
      connection: url,
      pool: {
        min: 2,
        max: 10,
      },
    };
  }

  if (client === "mysql") {
    return {
      client: "mysql2",
      connection: url,
      pool: {
        min: 2,
        max: 10,
      },
    };
  }

  throw new Error(`DATABASE_CLIENT no soportado: ${client}`);
}

export function createDatabaseConnection() {
  return knex(createConnectionConfig(serverEnv.database.client, serverEnv.database.url));
}
