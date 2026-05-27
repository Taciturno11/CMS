import type { DatabaseConnection } from "../../database/database.types";
import type { ScreenListFilters, ScreenProjectionRow } from "./screen.types";

export class ScreenRepository {
  constructor(private readonly db: DatabaseConnection) {}

  async listDetectedScreens(filters: ScreenListFilters) {
    const query = this.db("devices")
      .leftJoin("clients", "devices.client_id", "clients.id")
      .leftJoin("locations", "devices.location_id", "locations.id")
      .leftJoin("device_screens", "devices.device_id", "device_screens.device_id")
      .select<ScreenProjectionRow[]>([
        "devices.device_id as device_id",
        "devices.enrollment_code as enrollment_code",
        "devices.state as device_state",
        "devices.business_model as business_model",
        "devices.mode as mode",
        "devices.client_id as client_id",
        "clients.name as client_name",
        "devices.location_id as location_id",
        "locations.name as location_name",
        "devices.last_seen_at as last_seen_at",
        "devices.updated_at as device_updated_at",
        "device_screens.id as screen_id",
        "device_screens.output_name as output_name",
        "device_screens.resolution as resolution",
        "device_screens.width as width",
        "device_screens.height as height",
        "device_screens.x as x",
        "device_screens.y as y",
        "device_screens.rotation as rotation",
        "device_screens.is_confirmed as is_confirmed",
        "device_screens.is_detected as is_detected",
        "device_screens.last_reported_at as last_reported_at",
        "device_screens.missing_since as missing_since",
      ])
      .orderBy("devices.created_at", "desc")
      .orderBy("device_screens.output_name", "asc");

    if (filters.clientId) {
      query.where("devices.client_id", filters.clientId);
    }

    if (filters.locationId) {
      query.where("devices.location_id", filters.locationId);
    }

    if (filters.state) {
      query.where("devices.state", filters.state);
    }

    return query;
  }
}
