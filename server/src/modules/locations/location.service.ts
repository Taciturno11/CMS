import type { AuthenticatedRequestUser } from "../auth/auth.types";
import type { LocationRepository } from "./location.repository";
import type { CreateLocationPayload, LocationRecord, UpdateLocationPayload } from "./location.types";

function badRequest(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 400;
  return error;
}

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

export class LocationService {
  constructor(private readonly locationRepository: LocationRepository) {}

  async listLocations(user: AuthenticatedRequestUser, clientId?: string) {
    if (user.role === "operador_eventos") {
      const locations = await this.locationRepository.listLocationsByUserId(user.userId);
      return {
        status: "ok",
        data: locations.map((location) => this.locationRepository.toPublicLocation(location)),
      };
    }

    const scopedClientId = user.role === "usuario_cliente" ? user.clientId : clientId;
    if (user.role === "usuario_cliente" && !scopedClientId) {
      throw forbidden();
    }

    const locations = await this.locationRepository.listLocations(scopedClientId ?? undefined);
    return {
      status: "ok",
      data: locations.map((location) => this.locationRepository.toPublicLocation(location)),
    };
  }

  async createLocation(payload: CreateLocationPayload) {
    const clientExists = await this.locationRepository.clientExists(payload.clientId);
    if (!clientExists) {
      throw badRequest("clientId no existe.");
    }

    const location = await this.locationRepository.createLocation(payload);
    if (!location) {
      throw new Error("No se pudo crear la sede.");
    }

    return {
      status: "ok",
      data: this.locationRepository.toPublicLocation(location),
    };
  }

  async getLocation(user: AuthenticatedRequestUser, locationId: string) {
    const location = await this.findLocationOrFail(locationId);
    await this.ensureCanReadLocation(user, location);

    return {
      status: "ok",
      data: this.locationRepository.toPublicLocation(location),
    };
  }

  async updateLocation(locationId: string, payload: UpdateLocationPayload) {
    const location = await this.locationRepository.updateLocation(locationId, payload);
    if (!location) {
      throw notFound("Sede no encontrada.");
    }

    return {
      status: "ok",
      data: this.locationRepository.toPublicLocation(location),
    };
  }

  private async findLocationOrFail(locationId: string) {
    const location = await this.locationRepository.findLocationById(locationId);
    if (!location) {
      throw notFound("Sede no encontrada.");
    }

    return location;
  }

  private async ensureCanReadLocation(user: AuthenticatedRequestUser, location: LocationRecord) {
    if (user.role === "admin_unitek") {
      return;
    }

    if (user.role === "usuario_cliente" && user.clientId && user.clientId === location.client_id) {
      return;
    }

    if (user.role === "operador_eventos" && user.clientId === location.client_id) {
      if (await this.locationRepository.userHasLocationAccess(user.userId, location.id)) {
        return;
      }
    }

    throw forbidden();
  }
}
