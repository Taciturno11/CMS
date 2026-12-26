import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireAnyRole, requireRole } from "../../shared/auth/auth.middleware";
import { DeviceController } from "./device.controller";
import { DeviceRepository } from "./device.repository";
import { DeviceService } from "./device.service";
import { MediaService } from "../media/media.service";
import { EventMediaController } from "../media/media.event-controller";
import { uploadEventMedia } from "../media/media.event-upload";
import { serverEnv } from "../../config/env";

export function createDeviceClientRouter(databaseService: DatabaseService) {
  const router = Router();
  const deviceRepository = new DeviceRepository(databaseService.db);
  const deviceService = new DeviceService(deviceRepository);
  const deviceController = new DeviceController(deviceService);
  const eventMediaController = new EventMediaController(new MediaService(serverEnv.uploadsDir, databaseService.db));

  router.use(requireAuth);
  router.get("/", requireAnyRole(["usuario_cliente", "operador_eventos"]), asyncHandler(deviceController.listClientDevices));
  router.get("/:deviceId", requireAnyRole(["usuario_cliente", "operador_eventos"]), asyncHandler(deviceController.getClientDevice));
  router.put("/:deviceId/content", requireRole("usuario_cliente"), asyncHandler(deviceController.updateClientDeviceContent));
  router.patch("/:deviceId/screens/:screenId", requireRole("usuario_cliente"), asyncHandler(deviceController.updateClientDeviceScreen));
  router.put("/:deviceId/screens/layout", requireRole("usuario_cliente"), asyncHandler(deviceController.updateClientDeviceScreensLayout));
  router.put("/:deviceId/screens/order", requireRole("usuario_cliente"), asyncHandler(deviceController.updateClientDeviceScreensOrder));
  router.put("/:deviceId/tv-config", requireRole("usuario_cliente"), asyncHandler(deviceController.updateClientDeviceTvConfig));
  router.get("/:deviceId/tv-live/editor-state", requireRole("usuario_cliente"), asyncHandler(deviceController.getClientDeviceTvLiveEditorState));
  router.put("/:deviceId/tv-live/draft", requireRole("usuario_cliente"), asyncHandler(deviceController.saveClientDeviceTvLiveDraft));
  router.put("/:deviceId/tv-live/publish", requireRole("usuario_cliente"), asyncHandler(deviceController.publishClientDeviceTvLive));
  router.delete("/:deviceId/tv-live/draft", requireRole("usuario_cliente"), asyncHandler(deviceController.discardClientDeviceTvLiveDraft));
  router.get("/:deviceId/tv-live/event", requireAnyRole(["usuario_cliente", "operador_eventos"]), asyncHandler(deviceController.getClientDeviceTvLiveEvent));
  router.put("/:deviceId/tv-live/event", requireAnyRole(["usuario_cliente", "operador_eventos"]), asyncHandler(deviceController.saveClientDeviceTvLiveEvent));
  router.post("/:deviceId/tv-live/event/launch", requireAnyRole(["usuario_cliente", "operador_eventos"]), asyncHandler(deviceController.launchClientDeviceTvLiveEvent));
  router.post("/:deviceId/tv-live/event/stop", requireAnyRole(["usuario_cliente", "operador_eventos"]), asyncHandler(deviceController.stopClientDeviceTvLiveEvent));
  router.post(
    "/:deviceId/tv-live/event/media",
    requireAnyRole(["usuario_cliente", "operador_eventos"]),
    asyncHandler(async (req, _res, next) => {
      await deviceService.ensureClientEventDeviceAccess(req.authUser!, String(req.params.deviceId));
      next();
    }),
    uploadEventMedia.single("file"),
    asyncHandler(eventMediaController.upload),
  );

  return router;
}
