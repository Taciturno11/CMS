import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireAnyRole } from "../../shared/auth/auth.middleware";
import { uploadMedia } from "./media.upload";
import type { MediaService } from "./media.service";
import { MediaController } from "./media.controller";

export function createMediaRouter(mediaService: MediaService) {
  const router = Router();
  const mediaController = new MediaController(mediaService);

  router.get("/", requireAuth, requireAnyRole(["admin_unitek", "usuario_cliente"]), asyncHandler(mediaController.listMedia));
  router.post("/upload", requireAuth, requireAnyRole(["admin_unitek", "usuario_cliente"]), uploadMedia.single("file"), asyncHandler(mediaController.uploadMedia));
  router.delete("/:filename", requireAuth, requireAnyRole(["admin_unitek", "usuario_cliente"]), asyncHandler(mediaController.deleteMedia));

  return router;
}
