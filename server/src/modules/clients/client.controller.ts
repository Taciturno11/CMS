import type { Request, Response } from "express";
import type { ClientService } from "./client.service";
import { validateCreateClientPayload, validateUpdateClientPayload } from "./client.validation";

export class ClientController {
  constructor(private readonly clientService: ClientService) {}

  listClients = async (_req: Request, res: Response) => {
    res.json(await this.clientService.listClients());
  };

  createClient = async (req: Request, res: Response) => {
    res.status(201).json(await this.clientService.createClient(validateCreateClientPayload(req.body)));
  };

  getOwnClient = async (req: Request, res: Response) => {
    res.json(await this.clientService.getOwnClient(req.authUser!));
  };

  getClient = async (req: Request, res: Response) => {
    res.json(await this.clientService.getClient(String(req.params.clientId)));
  };

  updateClient = async (req: Request, res: Response) => {
    res.json(await this.clientService.updateClient(String(req.params.clientId), validateUpdateClientPayload(req.body)));
  };
}
