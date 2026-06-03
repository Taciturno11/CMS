import type { Request, Response } from "express";
import type { MediaService } from "./media.service";

export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  uploadMedia = async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: "No se recibio ningun archivo." });
      return;
    }

    res.json(await this.mediaService.registerUploadedMedia(req.file, req.authUser!));
  };

  listMedia = async (req: Request, res: Response) => {
    res.json(await this.mediaService.listMedia(req.authUser!));
  };

  deleteMedia = async (req: Request, res: Response) => {
    const filename = String(req.params.filename);
    await this.mediaService.deleteMedia(filename, req.authUser!);
    res.json({ status: "ok" });
  };
}
