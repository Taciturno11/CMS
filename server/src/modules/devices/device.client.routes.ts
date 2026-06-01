import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth } from "../../shared/auth/auth.middleware";
import { DeviceController } from "./device.controller";
import { DeviceRepository } from "./device.repository";
import { DeviceService } from "./device.service";

export function createDeviceClientRouter(databaseService: DatabaseService) {
  const router = Router();
  const deviceRepository = new DeviceRepository(databaseService.db);
  const deviceService = new DeviceService(deviceRepository);
  const deviceController = new DeviceController(deviceService);

  router.use(requireAuth);
  router.get("/", asyncHandler(deviceController.listClientDevices));

  return router;
}
