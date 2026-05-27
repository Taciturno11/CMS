import type { ScreenRepository } from "./screen.repository";
import type { PublicDeviceScreensGroup, ScreenListFilters, ScreenProjectionRow } from "./screen.types";

export class ScreenService {
  constructor(private readonly screenRepository: ScreenRepository) {}

  async listDetectedScreens(filters: ScreenListFilters) {
    const rows = await this.screenRepository.listDetectedScreens(filters);

    return {
      status: "ok",
      data: this.groupRowsByDevice(rows),
    };
  }

  private groupRowsByDevice(rows: ScreenProjectionRow[]) {
    const groups = new Map<string, PublicDeviceScreensGroup>();

    for (const row of rows) {
      const existing = groups.get(row.device_id);
      const group =
        existing ??
        {
          deviceId: row.device_id,
          deviceName: row.enrollment_code || row.device_id,
          deviceState: row.device_state,
          businessModel: row.business_model,
          mode: row.mode,
          clientId: row.client_id,
          clientName: row.client_name,
          locationId: row.location_id,
          locationName: row.location_name,
          lastSeenAt: row.last_seen_at,
          screenCount: 0,
          detectedScreenCount: 0,
          screens: [],
        };

      if (row.screen_id && row.output_name && row.resolution && row.width !== null && row.height !== null && row.x !== null && row.y !== null) {
        group.screens.push({
          id: row.screen_id,
          output: row.output_name,
          resolution: row.resolution,
          width: row.width,
          height: row.height,
          x: row.x,
          y: row.y,
          rotation: row.rotation ?? 0,
          position: null,
          relativeTo: null,
          isConfirmed: Boolean(row.is_confirmed),
          isDetected: row.is_detected !== false,
          lastReportedAt: row.last_reported_at,
          missingSince: row.missing_since,
        });
        group.screenCount = group.screens.length;
        group.detectedScreenCount = group.screens.filter((screen) => screen.isDetected).length;
      }

      groups.set(row.device_id, group);
    }

    return Array.from(groups.values());
  }
}
