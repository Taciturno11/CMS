import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { DeviceController } from "./device.controller";
import { DeviceRepository } from "./device.repository";
import { DeviceService } from "./device.service";

export function createDeviceAdminRouter(databaseService: DatabaseService) {
  const router = Router();
  const deviceRepository = new DeviceRepository(databaseService.db);
  const deviceService = new DeviceService(deviceRepository);
  const deviceController = new DeviceController(deviceService);

  router.get("/", asyncHandler(deviceController.listDevices));
  router.post("/activate", asyncHandler(deviceController.activateDevice));
  router.get("/:deviceId", asyncHandler(deviceController.getDevice));
  router.patch("/:deviceId/state", asyncHandler(deviceController.updateDeviceState));

  return router;
}
