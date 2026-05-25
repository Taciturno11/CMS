import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireRole } from "../../shared/auth/auth.middleware";
import type { ConfigService } from "./config.service";
import { ConfigController } from "./config.controller";

export function createConfigRouter(configService: ConfigService) {
  const router = Router();
  const configController = new ConfigController(configService);

  router.get("/", configController.getConfig);
  router.post("/", requireAuth, requireRole("admin_unitek"), asyncHandler(configController.saveConfig));
  router.get("/stream", configController.streamConfig);

  return router;
}
