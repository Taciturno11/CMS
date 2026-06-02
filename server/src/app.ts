import cors from "cors";
import express from "express";
import fsSync from "node:fs";
import path from "node:path";
import { serverEnv } from "./config/env";
import { DatabaseService } from "./database/database.service";
import { ConfigService } from "./modules/config/config.service";
import { createDeviceAdminRouter } from "./modules/devices/device.admin.routes";
import { createDeviceClientRouter } from "./modules/devices/device.client.routes";
import { createDeviceRouter } from "./modules/devices/device.routes";
import { createApiRouter } from "./routes/index.routes";
import { errorHandler } from "./shared/error-handler";

export type AppContext = {
  configService: ConfigService;
};

export function createApp(databaseService: DatabaseService): AppContext & { app: express.Express } {
  const app = express();
  const { apiRouter, configService } = createApiRouter(databaseService);

  app.use(cors());
  app.use(express.json({ limit: serverEnv.bodyLimit }));
  app.use("/uploads", express.static(serverEnv.uploadsDir));
  app.use("/api/mydevices", createDeviceClientRouter(databaseService));
  app.use("/api", apiRouter);
  app.use("/device", createDeviceRouter(databaseService));
  app.use("/devices", createDeviceAdminRouter(databaseService));

  app.use(errorHandler);

  if (fsSync.existsSync(serverEnv.distDir)) {
    app.use(express.static(serverEnv.distDir));

    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(serverEnv.distDir, "index.html"));
    });
  }

  return { app, configService };
}
