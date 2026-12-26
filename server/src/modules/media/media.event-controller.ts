import type { Request, Response } from "express";
import type { MediaService } from "./media.service";

export class EventMediaController {
  constructor(private readonly mediaService: MediaService) {}

  upload = async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: "No se recibio ningun archivo." });
      return;
    }

    res.json(await this.mediaService.registerEventMedia(req.file, req.authUser!, String(req.params.deviceId)));
  };
}
