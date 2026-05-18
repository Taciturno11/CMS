import type { Request, Response } from "express";
import type { MediaService } from "./media.service";

export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  uploadMedia = (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: "No se recibio ningun archivo." });
      return;
    }

    const isVideo = req.file.mimetype.startsWith("video/");
    res.json({
      url: `/uploads/${req.file.filename}`,
      name: req.file.originalname,
      type: isVideo ? "video" : "image",
      size: req.file.size,
    });
  };

  listMedia = async (_req: Request, res: Response) => {
    res.json(await this.mediaService.listMedia());
  };

  deleteMedia = async (req: Request, res: Response) => {
    const filename = String(req.params.filename);
    await this.mediaService.deleteMedia(filename);
    res.json({ status: "ok" });
  };
}
