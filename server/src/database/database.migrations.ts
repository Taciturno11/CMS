import type { DatabaseConnection } from "./database.types";

export async function runDatabaseMigrations(db: DatabaseConnection) {
  const hasUsers = await db.schema.hasTable("users");

  if (!hasUsers) {
    await db.schema.createTable("users", (table) => {
      table.string("id").primary();
      table.string("username").notNullable().unique();
      table.string("password_hash").notNullable();
      table.string("role").notNullable();
      table.boolean("is_active").notNullable().defaultTo(true);
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
    });
  }

  const hasClients = await db.schema.hasTable("clients");

  if (!hasClients) {
    await db.schema.createTable("clients", (table) => {
      table.string("id").primary();
      table.string("name").notNullable();
      table.string("tax_id");
      table.string("status").notNullable().defaultTo("active");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
    });
  }

  const hasLocations = await db.schema.hasTable("locations");

  if (!hasLocations) {
    await db.schema.createTable("locations", (table) => {
      table.string("id").primary();
      table.string("client_id").notNullable();
      table.string("name").notNullable();
      table.string("address");
      table.string("status").notNullable().defaultTo("active");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("client_id").references("clients.id").onDelete("CASCADE");
    });
  }

  const hasScreens = await db.schema.hasTable("screens");

  if (!hasScreens) {
    await db.schema.createTable("screens", (table) => {
      table.string("id").primary();
      table.string("location_id").notNullable();
      table.string("name").notNullable();
      table.integer("width").notNullable().defaultTo(1920);
      table.integer("height").notNullable().defaultTo(1080);
      table.integer("x").notNullable().defaultTo(0);
      table.integer("y").notNullable().defaultTo(0);
      table.string("status").notNullable().defaultTo("active");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("location_id").references("locations.id").onDelete("CASCADE");
    });
  }

  const hasDeviceConfigRequests = await db.schema.hasTable("device_config_requests");

  if (!hasDeviceConfigRequests) {
    await db.schema.createTable("device_config_requests", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable().defaultTo("");
      table.string("enrollment_code").notNullable().defaultTo("");
      table.text("payload_json").notNullable();
      table.timestamp("received_at").notNullable().defaultTo(db.fn.now());
    });
  }

  const hasDevices = await db.schema.hasTable("devices");

  if (!hasDevices) {
    await db.schema.createTable("devices", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable().unique();
      table.string("enrollment_code").notNullable().unique();
      table.string("state").notNullable().defaultTo("provisioning");
      table.string("business_model").notNullable().defaultTo("digital_menu");
      table.string("mode").notNullable().defaultTo("menu");
      table.string("client_id");
      table.string("location_id");
      table.string("player_id");
      table.string("agent_version");
      table.string("os_info");
      table.string("local_ip");
      table.timestamp("last_seen_at");
      table.timestamp("registered_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("activated_at");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
    });
  }

  const hasDeviceScreens = await db.schema.hasTable("device_screens");

  if (!hasDeviceScreens) {
    await db.schema.createTable("device_screens", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable();
      table.string("output_name").notNullable();
      table.string("resolution").notNullable();
      table.integer("width").notNullable();
      table.integer("height").notNullable();
      table.integer("x").notNullable().defaultTo(0);
      table.integer("y").notNullable().defaultTo(0);
      table.boolean("is_confirmed").notNullable().defaultTo(false);
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.unique(["device_id", "output_name"]);
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
    });
  }

  const hasDeviceHeartbeats = await db.schema.hasTable("device_heartbeats");

  if (!hasDeviceHeartbeats) {
    await db.schema.createTable("device_heartbeats", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable();
      table.string("state").notNullable();
      table.string("mode");
      table.string("agent_version");
      table.string("local_ip");
      table.text("payload_json").notNullable();
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
    });
  }

  const hasDeviceEvents = await db.schema.hasTable("device_events");

  if (!hasDeviceEvents) {
    await db.schema.createTable("device_events", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable().defaultTo("");
      table.string("event_type").notNullable();
      table.string("severity").notNullable().defaultTo("info");
      table.string("message").notNullable().defaultTo("");
      table.text("payload_json").notNullable();
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
    });
  }
}
