import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler";
import { uploadMedia } from "./media.upload";
import type { MediaService } from "./media.service";
import { MediaController } from "./media.controller";

export function createMediaRouter(mediaService: MediaService) {
  const router = Router();
  const mediaController = new MediaController(mediaService);

  router.post("/upload", uploadMedia.single("file"), mediaController.uploadMedia);
  router.get("/", asyncHandler(mediaController.listMedia));
  router.delete("/:filename", asyncHandler(mediaController.deleteMedia));

  return router;
}
