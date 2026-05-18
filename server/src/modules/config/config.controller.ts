import type { Request, Response } from "express";
import type { SignageConfig } from "./config.repository";
import type { ConfigService } from "./config.service";

export class ConfigController {
  constructor(private readonly configService: ConfigService) {}

  getConfig = (_req: Request, res: Response) => {
    res.json(this.configService.getConfig());
  };

  saveConfig = async (req: Request, res: Response) => {
    const payload = req.body as SignageConfig;

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      res.status(400).json({ error: "La configuracion debe ser un objeto JSON." });
      return;
    }

    await this.configService.saveConfig(payload);
    res.json({ status: "ok" });
  };

  streamConfig = (req: Request, res: Response) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    this.configService.addStreamClient(res);

    req.on("close", () => {
      this.configService.removeStreamClient(res);
    });
  };
}
