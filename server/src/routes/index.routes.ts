import { Router } from "express";
import type { DatabaseService } from "../database/database.service";
import { createAuthRouter } from "../modules/auth/auth.routes";
import { createClientRouter } from "../modules/clients/client.routes";
import { ConfigRepository } from "../modules/config/config.repository";
import { ConfigService } from "../modules/config/config.service";
import { createConfigRouter } from "../modules/config/config.routes";
import { createDeviceAdminRouter } from "../modules/devices/device.admin.routes";
import { createDeviceClientRouter } from "../modules/devices/device.client.routes";
import { createHealthRouter } from "../modules/health/health.routes";
import { createLocationRouter } from "../modules/locations/location.routes";
import { MediaService } from "../modules/media/media.service";
import { createMediaRouter } from "../modules/media/media.routes";
import { createScreenRouter } from "../modules/screens/screen.routes";
import { createUserRouter } from "../modules/users/user.routes";
import { serverEnv } from "../config/env";

export type ApiRouterContext = {
  configService: ConfigService;
};

export function createApiRouter(databaseService: DatabaseService): ApiRouterContext & { apiRouter: Router } {
  const apiRouter = Router();

  const configRepository = new ConfigRepository(serverEnv.configFile);
  const configService = new ConfigService(configRepository);
  const mediaService = new MediaService(serverEnv.uploadsDir, databaseService.db);

  apiRouter.use("/health", createHealthRouter(databaseService));
  apiRouter.use("/auth", createAuthRouter(databaseService));
  apiRouter.use("/clients", createClientRouter(databaseService));
  apiRouter.use("/locations", createLocationRouter(databaseService));
  apiRouter.use("/users", createUserRouter(databaseService));
  apiRouter.use("/devices", createDeviceAdminRouter(databaseService));
  apiRouter.use("/me/devices", createDeviceClientRouter(databaseService));
  apiRouter.use("/screens", createScreenRouter(databaseService));
  apiRouter.use("/config", createConfigRouter(configService));
  apiRouter.use("/media", createMediaRouter(mediaService));

  return { apiRouter, configService };
}
