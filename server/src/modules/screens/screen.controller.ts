import type { Request, Response } from "express";
import type { ScreenService } from "./screen.service";
import { validateScreenListFilters } from "./screen.validation";

export class ScreenController {
  constructor(private readonly screenService: ScreenService) {}

  listDetectedScreens = async (req: Request, res: Response) => {
    res.json(await this.screenService.listDetectedScreens(validateScreenListFilters(req.query)));
  };
}
