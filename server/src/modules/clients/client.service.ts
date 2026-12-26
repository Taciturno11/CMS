import type { AuthenticatedRequestUser } from "../auth/auth.types";
import type { ClientRepository } from "./client.repository";
import type { CreateClientPayload, UpdateClientPayload } from "./client.types";

function notFound(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 404;
  return error;
}

function forbidden(message = "Permisos insuficientes.") {
  const error = new Error(message) as Error & { status: number };
  error.status = 403;
  return error;
}

export class ClientService {
  constructor(private readonly clientRepository: ClientRepository) {}

  async listClients() {
    const clients = await this.clientRepository.listClients();
    return {
      status: "ok",
      data: clients.map((client) => this.clientRepository.toPublicClient(client)),
    };
  }

  async createClient(payload: CreateClientPayload) {
    const client = await this.clientRepository.createClient(payload);
    if (!client) {
      throw new Error("No se pudo crear el cliente.");
    }

    return {
      status: "ok",
      data: this.clientRepository.toPublicClient(client),
    };
  }

  async getClient(clientId: string) {
    const client = await this.clientRepository.findClientById(clientId);
    if (!client) {
      throw notFound("Cliente no encontrado.");
    }

    return {
      status: "ok",
      data: this.clientRepository.toPublicClient(client),
    };
  }

  async updateClient(clientId: string, payload: UpdateClientPayload) {
    const client = await this.clientRepository.updateClient(clientId, payload);
    if (!client) {
      throw notFound("Cliente no encontrado.");
    }

    return {
      status: "ok",
      data: this.clientRepository.toPublicClient(client),
    };
  }

  async getOwnClient(user: AuthenticatedRequestUser) {
    if ((user.role !== "usuario_cliente" && user.role !== "operador_eventos") || !user.clientId) {
      throw forbidden();
    }

    const client = await this.clientRepository.findClientById(user.clientId);
    if (!client) {
      throw notFound("Cliente no encontrado.");
    }

    return {
      status: "ok",
      data: this.clientRepository.toPublicClient(client),
    };
  }
}
