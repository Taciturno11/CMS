import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireRole } from "../../shared/auth/auth.middleware";
import { DeviceController } from "./device.controller";
import { DeviceRepository } from "./device.repository";
import { DeviceService } from "./device.service";

export function createDeviceAdminRouter(databaseService: DatabaseService) {
  const router = Router();
  const deviceRepository = new DeviceRepository(databaseService.db);
  const deviceService = new DeviceService(deviceRepository);
  const deviceController = new DeviceController(deviceService);

  router.use(requireAuth, requireRole("admin_unitek"));
  router.get("/", asyncHandler(deviceController.listDevices));
  router.post("/activate", asyncHandler(deviceController.activateDevice));
  router.get("/:deviceId", asyncHandler(deviceController.getDevice));
  router.delete("/:deviceId", asyncHandler(deviceController.deleteDevice));
  router.post("/:deviceId/unlink", asyncHandler(deviceController.unlinkDevice));
  router.patch("/:deviceId/details", asyncHandler(deviceController.updateDeviceDetails));
  router.put("/:deviceId/screens/layout", asyncHandler(deviceController.updateDeviceScreensLayout));
  router.put("/:deviceId/screens/order", asyncHandler(deviceController.updateDeviceScreensOrder));
  router.patch("/:deviceId/screens/:screenId", asyncHandler(deviceController.updateDeviceScreen));
  router.patch("/:deviceId/state", asyncHandler(deviceController.updateDeviceState));
  router.put("/:deviceId/content", asyncHandler(deviceController.updateDeviceContent));
  router.put("/:deviceId/tv-config", asyncHandler(deviceController.updateDeviceTvConfig));
  router.get("/:deviceId/tv-live/editor-state", asyncHandler(deviceController.getDeviceTvLiveEditorState));
  router.put("/:deviceId/tv-live/draft", asyncHandler(deviceController.saveDeviceTvLiveDraft));
  router.put("/:deviceId/tv-live/publish", asyncHandler(deviceController.publishDeviceTvLive));
  router.delete("/:deviceId/tv-live/draft", asyncHandler(deviceController.discardDeviceTvLiveDraft));
  router.get("/:deviceId/tv-live/event", asyncHandler(deviceController.getDeviceTvLiveEvent));
  router.put("/:deviceId/tv-live/event", asyncHandler(deviceController.saveDeviceTvLiveEvent));
  router.post("/:deviceId/tv-live/event/launch", asyncHandler(deviceController.launchDeviceTvLiveEvent));
  router.post("/:deviceId/tv-live/event/stop", asyncHandler(deviceController.stopDeviceTvLiveEvent));

  return router;
}
