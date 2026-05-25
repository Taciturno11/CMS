import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireRole } from "../../shared/auth/auth.middleware";
import { LocationController } from "./location.controller";
import { LocationRepository } from "./location.repository";
import { LocationService } from "./location.service";

export function createLocationRouter(databaseService: DatabaseService) {
  const router = Router();
  const locationRepository = new LocationRepository(databaseService.db);
  const locationService = new LocationService(locationRepository);
  const locationController = new LocationController(locationService);

  router.use(requireAuth);
  router.get("/", asyncHandler(locationController.listLocations));
  router.post("/", requireRole("admin_unitek"), asyncHandler(locationController.createLocation));
  router.get("/:locationId", asyncHandler(locationController.getLocation));
  router.patch("/:locationId", requireRole("admin_unitek"), asyncHandler(locationController.updateLocation));

  return router;
}
