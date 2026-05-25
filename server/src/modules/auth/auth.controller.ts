import type { Request, Response } from "express";
import { parseDisableTwoFactorPayload, parseLoginPayload, parseResendOtpPayload, parseVerifyOtpPayload } from "./auth.validation";
import type { AuthService } from "./auth.service";

function requireAuthUserId(req: Request) {
  if (!req.authUser?.userId) {
    const error = new Error("No autorizado.") as Error & { status: number };
    error.status = 401;
    throw error;
  }

  return req.authUser.userId;
}

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = async (req: Request, res: Response) => {
    const payload = parseLoginPayload(req.body);
    res.json(await this.authService.login(payload));
  };

  verifyLoginOtp = async (req: Request, res: Response) => {
    const payload = parseVerifyOtpPayload(req.body);
    res.json(await this.authService.verifyLoginOtp(payload));
  };

  resendLoginOtp = async (req: Request, res: Response) => {
    const payload = parseResendOtpPayload(req.body);
    res.json(await this.authService.resendLoginOtp(payload.challengeId));
  };

  me = async (req: Request, res: Response) => {
    res.json({ user: await this.authService.me(requireAuthUserId(req)) });
  };

  logout = async (_req: Request, res: Response) => {
    res.json(await this.authService.logout());
  };

  requestEnableTwoFactor = async (req: Request, res: Response) => {
    res.json(await this.authService.requestEnableTwoFactor(requireAuthUserId(req)));
  };

  confirmEnableTwoFactor = async (req: Request, res: Response) => {
    const payload = parseVerifyOtpPayload(req.body);
    res.json(await this.authService.confirmEnableTwoFactor(requireAuthUserId(req), payload));
  };

  disableTwoFactor = async (req: Request, res: Response) => {
    const payload = parseDisableTwoFactorPayload(req.body);
    res.json(await this.authService.disableTwoFactor(requireAuthUserId(req), payload));
  };
}
