import type { Request, Response } from "express";
import type { UserService } from "./user.service";
import { validateCreateUserPayload, validateUpdateUserPasswordPayload, validateUpdateUserPayload } from "./user.validation";

export class UserController {
  constructor(private readonly userService: UserService) {}

  listUsers = async (_req: Request, res: Response) => {
    res.json(await this.userService.listUsers());
  };

  createUser = async (req: Request, res: Response) => {
    res.status(201).json(await this.userService.createUser(validateCreateUserPayload(req.body)));
  };

  getUser = async (req: Request, res: Response) => {
    res.json(await this.userService.getUser(String(req.params.userId)));
  };

  updateUser = async (req: Request, res: Response) => {
    res.json(await this.userService.updateUser(String(req.params.userId), validateUpdateUserPayload(req.body)));
  };

  updateUserPassword = async (req: Request, res: Response) => {
    res.json(await this.userService.updateUserPassword(String(req.params.userId), validateUpdateUserPasswordPayload(req.body)));
  };
}
