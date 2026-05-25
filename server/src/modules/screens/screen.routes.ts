import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireRole } from "../../shared/auth/auth.middleware";
import { ScreenController } from "./screen.controller";
import { ScreenRepository } from "./screen.repository";
import { ScreenService } from "./screen.service";

export function createScreenRouter(databaseService: DatabaseService) {
  const router = Router();
  const screenRepository = new ScreenRepository(databaseService.db);
  const screenService = new ScreenService(screenRepository);
  const screenController = new ScreenController(screenService);

  router.use(requireAuth, requireRole("admin_unitek"));
  router.get("/", asyncHandler(screenController.listDetectedScreens));

  return router;
}
