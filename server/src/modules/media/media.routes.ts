import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireRole } from "../../shared/auth/auth.middleware";
import { uploadMedia } from "./media.upload";
import type { MediaService } from "./media.service";
import { MediaController } from "./media.controller";

export function createMediaRouter(mediaService: MediaService) {
  const router = Router();
  const mediaController = new MediaController(mediaService);

  router.get("/", asyncHandler(mediaController.listMedia));
  router.post("/upload", requireAuth, requireRole("admin_unitek"), uploadMedia.single("file"), mediaController.uploadMedia);
  router.delete("/:filename", requireAuth, requireRole("admin_unitek"), asyncHandler(mediaController.deleteMedia));

  return router;
}
