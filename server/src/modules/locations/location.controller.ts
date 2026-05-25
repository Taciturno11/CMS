import type { Request, Response } from "express";
import type { LocationService } from "./location.service";
import { validateCreateLocationPayload, validateUpdateLocationPayload } from "./location.validation";

export class LocationController {
  constructor(private readonly locationService: LocationService) {}

  listLocations = async (req: Request, res: Response) => {
    const clientId = typeof req.query.clientId === "string" ? req.query.clientId.trim() : undefined;
    res.json(await this.locationService.listLocations(req.authUser!, clientId || undefined));
  };

  createLocation = async (req: Request, res: Response) => {
    res.status(201).json(await this.locationService.createLocation(validateCreateLocationPayload(req.body)));
  };

  getLocation = async (req: Request, res: Response) => {
    res.json(await this.locationService.getLocation(req.authUser!, String(req.params.locationId)));
  };

  updateLocation = async (req: Request, res: Response) => {
    res.json(await this.locationService.updateLocation(String(req.params.locationId), validateUpdateLocationPayload(req.body)));
  };
}
