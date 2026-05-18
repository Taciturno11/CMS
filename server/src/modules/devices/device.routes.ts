import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { DeviceController } from "./device.controller";
import { DeviceRepository } from "./device.repository";
import { DeviceService } from "./device.service";

export function createDeviceRouter(databaseService: DatabaseService) {
  const router = Router();
  const deviceRepository = new DeviceRepository(databaseService.db);
  const deviceService = new DeviceService(deviceRepository);
  const deviceController = new DeviceController(deviceService);

  router.post("/register", asyncHandler(deviceController.registerDevice));
  router.get("/config", asyncHandler(deviceController.getRuntimeConfig));
  router.post("/capabilities", asyncHandler(deviceController.receiveCapabilities));
  router.post("/status", asyncHandler(deviceController.receiveStatus));

  // Legacy debug endpoints kept during integration tests.
  router.post("/config", asyncHandler(deviceController.receiveConfig));
  router.get("/config/last", asyncHandler(deviceController.getLatestConfigRequest));

  return router;
}
