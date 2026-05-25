import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { authMiddleware } from "../../shared/auth/auth.middleware";
import { AuthController } from "./auth.controller";
import { AuthRepository } from "./auth.repository";
import { AuthService } from "./auth.service";

export function createAuthRouter(databaseService: DatabaseService) {
  const router = Router();
  const authRepository = new AuthRepository(databaseService.db);
  const authService = new AuthService(authRepository);
  const authController = new AuthController(authService);

  router.post("/login", asyncHandler(authController.login));
  router.post("/login/verify-otp", asyncHandler(authController.verifyLoginOtp));
  router.post("/login/resend-otp", asyncHandler(authController.resendLoginOtp));
  router.get("/me", authMiddleware, asyncHandler(authController.me));
  router.post("/logout", asyncHandler(authController.logout));
  router.post("/me/2fa/request-enable", authMiddleware, asyncHandler(authController.requestEnableTwoFactor));
  router.post("/me/2fa/confirm-enable", authMiddleware, asyncHandler(authController.confirmEnableTwoFactor));
  router.post("/me/2fa/disable", authMiddleware, asyncHandler(authController.disableTwoFactor));

  return router;
}
