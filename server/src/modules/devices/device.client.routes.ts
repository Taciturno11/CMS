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

  router.get("/", requireAuth, asyncHandler(deviceController.listClientDevices));
  router.get("/:deviceId", requireAuth, asyncHandler(deviceController.getClientDevice));
  router.put("/:deviceId/content", requireAuth, asyncHandler(deviceController.updateClientDeviceContent));
  router.patch("/:deviceId/screens/:screenId", requireAuth, asyncHandler(deviceController.updateClientDeviceScreen));
  router.put("/:deviceId/screens/layout", requireAuth, asyncHandler(deviceController.updateClientDeviceScreensLayout));
  router.put("/:deviceId/screens/order", requireAuth, asyncHandler(deviceController.updateClientDeviceScreensOrder));
  router.put("/:deviceId/tv-config", requireAuth, asyncHandler(deviceController.updateClientDeviceTvConfig));
  router.get("/:deviceId/tv-live/editor-state", requireAuth, asyncHandler(deviceController.getClientDeviceTvLiveEditorState));
  router.put("/:deviceId/tv-live/draft", requireAuth, asyncHandler(deviceController.saveClientDeviceTvLiveDraft));
  router.put("/:deviceId/tv-live/publish", requireAuth, asyncHandler(deviceController.publishClientDeviceTvLive));
  router.delete("/:deviceId/tv-live/draft", requireAuth, asyncHandler(deviceController.discardClientDeviceTvLiveDraft));
  router.get("/:deviceId/tv-live/event", requireAuth, asyncHandler(deviceController.getClientDeviceTvLiveEvent));
  router.put("/:deviceId/tv-live/event", requireAuth, asyncHandler(deviceController.saveClientDeviceTvLiveEvent));
  router.post("/:deviceId/tv-live/event/launch", requireAuth, asyncHandler(deviceController.launchClientDeviceTvLiveEvent));
  router.post("/:deviceId/tv-live/event/stop", requireAuth, asyncHandler(deviceController.stopClientDeviceTvLiveEvent));

  return router;
}
