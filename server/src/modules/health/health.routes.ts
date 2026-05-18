import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler";
import type { DatabaseService } from "../../database/database.service";
import { HealthController } from "./health.controller";

export function createHealthRouter(databaseService: DatabaseService) {
  const router = Router();
  const healthController = new HealthController(databaseService);

  router.get("/", asyncHandler(healthController.getHealth));
  router.get("/db", asyncHandler(healthController.getDatabaseHealth));

  return router;
}
