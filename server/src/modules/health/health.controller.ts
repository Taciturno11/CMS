import type { Request, Response } from "express";
import type { DatabaseService } from "../../database/database.service";

export class HealthController {
  constructor(private readonly databaseService: DatabaseService) {}

  getHealth = async (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      service: "cms-signage-api",
    });
  };

  getDatabaseHealth = async (_req: Request, res: Response) => {
    res.json(await this.databaseService.getHealth());
  };
}
