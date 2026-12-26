import type { DatabaseConnection } from "./database.types";

export async function runDatabaseMigrations(db: DatabaseConnection) {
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

  const hasUsers = await db.schema.hasTable("users");

  if (!hasUsers) {
    await db.schema.createTable("users", (table) => {
      table.string("id").primary();
      table.string("name").notNullable();
      table.string("email").notNullable().unique();
      table.string("username").unique();
      table.string("password_hash").notNullable();
      table.string("role").notNullable();
      table.string("client_id");
      table.boolean("is_active").notNullable().defaultTo(true);
      table.boolean("two_factor_enabled").notNullable().defaultTo(false);
      table.string("two_factor_method");
      table.timestamp("two_factor_enabled_at");
      table.timestamp("last_login_at");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("client_id").references("clients.id").onDelete("SET NULL");
    });
  } else {
    const hasName = await db.schema.hasColumn("users", "name");
    if (!hasName) {
      await db.schema.alterTable("users", (table) => {
        table.string("name").notNullable().defaultTo("Usuario");
      });
    }

    const hasEmail = await db.schema.hasColumn("users", "email");
    if (!hasEmail) {
      await db.schema.alterTable("users", (table) => {
        table.string("email");
      });
      await db("users").update({
        email: db.ref("username"),
      });
      try {
        await db.schema.alterTable("users", (table) => {
          table.unique(["email"]);
        });
      } catch {
        // Ignore if the index already exists or the engine cannot add it now.
      }
    }

    const hasUsername = await db.schema.hasColumn("users", "username");
    if (!hasUsername) {
      await db.schema.alterTable("users", (table) => {
        table.string("username");
      });
      await db("users").update({
        username: db.ref("email"),
      });
      try {
        await db.schema.alterTable("users", (table) => {
          table.unique(["username"]);
        });
      } catch {
        // Ignore if the index already exists or the engine cannot add it now.
      }
    }

    const hasClientId = await db.schema.hasColumn("users", "client_id");
    if (!hasClientId) {
      await db.schema.alterTable("users", (table) => {
        table.string("client_id");
      });
    }

    const hasLastLoginAt = await db.schema.hasColumn("users", "last_login_at");
    if (!hasLastLoginAt) {
      await db.schema.alterTable("users", (table) => {
        table.timestamp("last_login_at");
      });
    }

    const hasTwoFactorEnabled = await db.schema.hasColumn("users", "two_factor_enabled");
    if (!hasTwoFactorEnabled) {
      await db.schema.alterTable("users", (table) => {
        table.boolean("two_factor_enabled").notNullable().defaultTo(false);
      });
    }

    const hasTwoFactorMethod = await db.schema.hasColumn("users", "two_factor_method");
    if (!hasTwoFactorMethod) {
      await db.schema.alterTable("users", (table) => {
        table.string("two_factor_method");
      });
    }

    const hasTwoFactorEnabledAt = await db.schema.hasColumn("users", "two_factor_enabled_at");
    if (!hasTwoFactorEnabledAt) {
      await db.schema.alterTable("users", (table) => {
        table.timestamp("two_factor_enabled_at");
      });
    }
  }

  const hasAuthOtpChallenges = await db.schema.hasTable("auth_otp_challenges");

  if (!hasAuthOtpChallenges) {
    await db.schema.createTable("auth_otp_challenges", (table) => {
      table.string("id").primary();
      table.string("user_id").notNullable();
      table.string("email").notNullable();
      table.string("purpose").notNullable();
      table.string("code_hash").notNullable();
      table.timestamp("expires_at").notNullable();
      table.timestamp("consumed_at");
      table.integer("attempts_count").notNullable().defaultTo(0);
      table.integer("resend_count").notNullable().defaultTo(0);
      table.timestamp("last_sent_at");
      table.string("ip_address");
      table.string("user_agent");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("user_id").references("users.id").onDelete("CASCADE");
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

  const hasUserLocations = await db.schema.hasTable("user_locations");

  if (!hasUserLocations) {
    await db.schema.createTable("user_locations", (table) => {
      table.string("id").primary();
      table.string("user_id").notNullable();
      table.string("location_id").notNullable();
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.unique(["user_id", "location_id"]);
      table.index(["user_id"]);
      table.index(["location_id"]);
      table.foreign("user_id").references("users.id").onDelete("CASCADE");
      table.foreign("location_id").references("locations.id").onDelete("CASCADE");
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
      table.integer("detected_x").notNullable().defaultTo(0);
      table.integer("detected_y").notNullable().defaultTo(0);
      table.integer("rotation").notNullable().defaultTo(0);
      table.boolean("is_confirmed").notNullable().defaultTo(false);
      table.boolean("is_detected").notNullable().defaultTo(true);
      table.timestamp("last_reported_at");
      table.timestamp("missing_since");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.unique(["device_id", "output_name"]);
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
    });
  } else {
    const hasRotation = await db.schema.hasColumn("device_screens", "rotation");
    if (!hasRotation) {
      await db.schema.alterTable("device_screens", (table) => {
        table.integer("rotation").notNullable().defaultTo(0);
      });
    }

    const hasDetectedX = await db.schema.hasColumn("device_screens", "detected_x");
    if (!hasDetectedX) {
      await db.schema.alterTable("device_screens", (table) => {
        table.integer("detected_x").notNullable().defaultTo(0);
      });
      await db("device_screens").update({ detected_x: db.ref("x") });
    }

    const hasDetectedY = await db.schema.hasColumn("device_screens", "detected_y");
    if (!hasDetectedY) {
      await db.schema.alterTable("device_screens", (table) => {
        table.integer("detected_y").notNullable().defaultTo(0);
      });
      await db("device_screens").update({ detected_y: db.ref("y") });
    }

    const hasIsDetected = await db.schema.hasColumn("device_screens", "is_detected");
    if (!hasIsDetected) {
      await db.schema.alterTable("device_screens", (table) => {
        table.boolean("is_detected").notNullable().defaultTo(true);
      });
    }

    const hasLastReportedAt = await db.schema.hasColumn("device_screens", "last_reported_at");
    if (!hasLastReportedAt) {
      await db.schema.alterTable("device_screens", (table) => {
        table.timestamp("last_reported_at");
      });
    }

    const hasMissingSince = await db.schema.hasColumn("device_screens", "missing_since");
    if (!hasMissingSince) {
      await db.schema.alterTable("device_screens", (table) => {
        table.timestamp("missing_since");
      });
    }
  }

  const hasDeviceCaptureDevices = await db.schema.hasTable("device_capture_devices");

  if (!hasDeviceCaptureDevices) {
    await db.schema.createTable("device_capture_devices", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable();
      table.string("capture_id").notNullable();
      table.string("device_path");
      table.string("name");
      table.boolean("is_detected").notNullable().defaultTo(true);
      table.timestamp("last_reported_at");
      table.timestamp("missing_since");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.unique(["device_id", "capture_id"]);
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
    });
  }

  const hasMediaAssets = await db.schema.hasTable("media_assets");

  if (!hasMediaAssets) {
    await db.schema.createTable("media_assets", (table) => {
      table.string("id").primary();
      table.string("file_name").notNullable().unique();
      table.string("original_name").notNullable();
      table.string("mime_type").notNullable();
      table.string("type").notNullable();
      table.integer("size").notNullable().defaultTo(0);
      table.string("uploaded_by_user_id");
      table.string("client_id");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("uploaded_by_user_id").references("users.id").onDelete("SET NULL");
      table.foreign("client_id").references("clients.id").onDelete("CASCADE");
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

  const hasDeviceContentAssignments = await db.schema.hasTable("device_content_assignments");

  if (!hasDeviceContentAssignments) {
    await db.schema.createTable("device_content_assignments", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable();
      table.string("target_key").notNullable();
      table.string("content_type").notNullable();
      table.string("content_url").notNullable();
      table.string("content_name").notNullable().defaultTo("");
      table.string("fit_mode").notNullable().defaultTo("contain");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.unique(["device_id", "target_key"]);
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
    });
  } else {
    const hasFitMode = await db.schema.hasColumn("device_content_assignments", "fit_mode");
    if (!hasFitMode) {
      await db.schema.alterTable("device_content_assignments", (table) => {
        table.string("fit_mode").notNullable().defaultTo("contain");
      });
    }
  }

  const hasDeviceTvConfigs = await db.schema.hasTable("device_tv_configs");

  if (!hasDeviceTvConfigs) {
    await db.schema.createTable("device_tv_configs", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable().unique();
      table.string("input_source").notNullable().defaultTo("hdmi_capture_1");
      table.integer("input_width").notNullable().defaultTo(1280);
      table.integer("input_height").notNullable().defaultTo(720);
      table.integer("input_framerate").notNullable().defaultTo(30);
      table.boolean("overlay_enabled").notNullable().defaultTo(false);
      table.string("overlay_position").notNullable().defaultTo("bottom");
      table.integer("overlay_size_percent").notNullable().defaultTo(25);
      table.integer("overlay_left_percent").notNullable().defaultTo(20);
      table.integer("overlay_bottom_percent").notNullable().defaultTo(25);
      table.string("visibility_mode").notNullable().defaultTo("permanent");
      table.integer("visible_seconds").notNullable().defaultTo(120);
      table.integer("hidden_seconds").notNullable().defaultTo(30);
      table.integer("transition_seconds").notNullable().defaultTo(1);
      table.boolean("overlay_playlist_enabled").notNullable().defaultTo(false);
      table.jsonb("overlay_playlist_items").notNullable().defaultTo("[]");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
    });
  } else {
    const hasOverlayPlaylistEnabled = await db.schema.hasColumn("device_tv_configs", "overlay_playlist_enabled");
    if (!hasOverlayPlaylistEnabled) {
      await db.schema.alterTable("device_tv_configs", (table) => {
        table.boolean("overlay_playlist_enabled").notNullable().defaultTo(false);
      });
    }

    const hasOverlayPlaylistItems = await db.schema.hasColumn("device_tv_configs", "overlay_playlist_items");
    if (!hasOverlayPlaylistItems) {
      await db.schema.alterTable("device_tv_configs", (table) => {
        table.jsonb("overlay_playlist_items").notNullable().defaultTo("[]");
      });
    }
  }

  const hasDeviceTvLiveDrafts = await db.schema.hasTable("device_tv_live_drafts");

  if (!hasDeviceTvLiveDrafts) {
    await db.schema.createTable("device_tv_live_drafts", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable().unique();
      table.string("input_source").notNullable().defaultTo("hdmi_capture_1");
      table.integer("input_width").notNullable().defaultTo(1280);
      table.integer("input_height").notNullable().defaultTo(720);
      table.integer("input_framerate").notNullable().defaultTo(30);
      table.boolean("overlay_enabled").notNullable().defaultTo(false);
      table.string("overlay_position").notNullable().defaultTo("bottom");
      table.integer("overlay_size_percent").notNullable().defaultTo(25);
      table.integer("overlay_left_percent").notNullable().defaultTo(20);
      table.integer("overlay_bottom_percent").notNullable().defaultTo(25);
      table.string("visibility_mode").notNullable().defaultTo("permanent");
      table.integer("visible_seconds").notNullable().defaultTo(120);
      table.integer("hidden_seconds").notNullable().defaultTo(30);
      table.integer("transition_seconds").notNullable().defaultTo(1);
      table.string("overlay_content_type");
      table.string("overlay_content_url");
      table.string("overlay_content_name").notNullable().defaultTo("");
      table.string("overlay_fit_mode").notNullable().defaultTo("contain");
      table.boolean("overlay_playlist_enabled").notNullable().defaultTo(false);
      table.jsonb("overlay_playlist_items").notNullable().defaultTo("[]");
      table.string("updated_by");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
      table.foreign("updated_by").references("users.id").onDelete("SET NULL");
    });
  } else {
    const hasDraftOverlayPlaylistEnabled = await db.schema.hasColumn("device_tv_live_drafts", "overlay_playlist_enabled");
    if (!hasDraftOverlayPlaylistEnabled) {
      await db.schema.alterTable("device_tv_live_drafts", (table) => {
        table.boolean("overlay_playlist_enabled").notNullable().defaultTo(false);
      });
    }

    const hasDraftOverlayPlaylistItems = await db.schema.hasColumn("device_tv_live_drafts", "overlay_playlist_items");
    if (!hasDraftOverlayPlaylistItems) {
      await db.schema.alterTable("device_tv_live_drafts", (table) => {
        table.jsonb("overlay_playlist_items").notNullable().defaultTo("[]");
      });
    }
  }

  const hasDeviceTvLiveEvents = await db.schema.hasTable("device_tv_live_events");

  if (!hasDeviceTvLiveEvents) {
    await db.schema.createTable("device_tv_live_events", (table) => {
      table.string("id").primary();
      table.string("device_id").notNullable().unique();
      table.boolean("enabled").notNullable().defaultTo(false);
      table.string("type").notNullable().defaultTo("birthday");
      table.string("content_type");
      table.string("content_source");
      table.string("content_fit").notNullable().defaultTo("contain");
      table.string("audio_source");
      table.integer("capture_volume").notNullable().defaultTo(20);
      table.integer("music_volume").notNullable().defaultTo(100);
      table.string("position").notNullable().defaultTo("fullscreen");
      table.boolean("loop").notNullable().defaultTo(true);
      table.string("updated_by");
      table.timestamp("created_at").notNullable().defaultTo(db.fn.now());
      table.timestamp("updated_at").notNullable().defaultTo(db.fn.now());
      table.foreign("device_id").references("devices.device_id").onDelete("CASCADE");
      table.foreign("updated_by").references("users.id").onDelete("SET NULL");
    });
  }
}
