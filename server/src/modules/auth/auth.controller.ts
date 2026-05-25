import type { Request, Response } from "express";
import { parseLoginPayload } from "./auth.validation";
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

  me = async (req: Request, res: Response) => {
    res.json({ user: await this.authService.me(requireAuthUserId(req)) });
  };

  logout = async (_req: Request, res: Response) => {
    res.json(await this.authService.logout());
  };
}
