import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireRole } from "../../shared/auth/auth.middleware";
import { UserController } from "./user.controller";
import { UserRepository } from "./user.repository";
import { UserService } from "./user.service";

export function createUserRouter(databaseService: DatabaseService) {
  const router = Router();
  const userRepository = new UserRepository(databaseService.db);
  const userService = new UserService(userRepository);
  const userController = new UserController(userService);

  router.use(requireAuth, requireRole("admin_unitek"));
  router.get("/", asyncHandler(userController.listUsers));
  router.post("/", asyncHandler(userController.createUser));
  router.get("/:userId", asyncHandler(userController.getUser));
  router.patch("/:userId/password", asyncHandler(userController.updateUserPassword));
  router.patch("/:userId", asyncHandler(userController.updateUser));

  return router;
}
