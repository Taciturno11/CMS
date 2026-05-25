import { Router } from "express";
import type { DatabaseService } from "../../database/database.service";
import { asyncHandler } from "../../shared/async-handler";
import { requireAuth, requireRole } from "../../shared/auth/auth.middleware";
import { ClientController } from "./client.controller";
import { ClientRepository } from "./client.repository";
import { ClientService } from "./client.service";

export function createClientRouter(databaseService: DatabaseService) {
  const router = Router();
  const clientRepository = new ClientRepository(databaseService.db);
  const clientService = new ClientService(clientRepository);
  const clientController = new ClientController(clientService);

  router.use(requireAuth);
  router.get("/me", asyncHandler(clientController.getOwnClient));
  router.get("/", requireRole("admin_unitek"), asyncHandler(clientController.listClients));
  router.post("/", requireRole("admin_unitek"), asyncHandler(clientController.createClient));
  router.get("/:clientId", requireRole("admin_unitek"), asyncHandler(clientController.getClient));
  router.patch("/:clientId", requireRole("admin_unitek"), asyncHandler(clientController.updateClient));

  return router;
}
