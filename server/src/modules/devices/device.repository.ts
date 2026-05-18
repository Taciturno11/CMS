import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "../../database/database.types";
import type {
  DeviceConfigPayload,
  DeviceConfigRequestRecord,
  DeviceRecord,
  DeviceScreenRecord,
  DeviceState,
} from "./device.types";

type DeviceRegistrationInput = {
  deviceId: string;
  enrollmentCode: string;
};

type DeviceScreenUpsertInput = {
  deviceId: string;
  outputName: string;
  resolution: string;
  width: number;
  height: number;
  x: number;
  y: number;
};

type DeviceHeartbeatInput = {
  deviceId: string;
  state: string;
  mode?: string;
  agentVersion?: string;
  localIp?: string;
  payload: unknown;
};

type DeviceActivationInput = {
  enrollmentCode: string;
  clientId?: string;
  locationId?: string;
  playerId?: string;
  businessModel?: string;
  mode?: string;
  name?: string;
};

export class DeviceRepository {
  constructor(private readonly db: DatabaseConnection) {}

  async upsertRegisteredDevice(input: DeviceRegistrationInput) {
    const now = new Date();
    const existing = await this.findDeviceByDeviceId(input.deviceId);

    if (existing) {
      await this.db("devices")
        .where({ device_id: input.deviceId })
        .update({
          enrollment_code: input.enrollmentCode || existing.enrollment_code,
          last_seen_at: now,
          updated_at: now,
        });

      return this.findDeviceByDeviceId(input.deviceId);
    }

    const record = {
      id: randomUUID(),
      device_id: input.deviceId,
      enrollment_code: input.enrollmentCode,
      state: "provisioning",
      last_seen_at: now,
    };

    await this.db("devices").insert(record);
    return this.findDeviceByDeviceId(input.deviceId);
  }

  async findDeviceByDeviceId(deviceId: string) {
    return this.db<DeviceRecord>("devices").where({ device_id: deviceId }).first();
  }

  async findDeviceByEnrollmentCode(enrollmentCode: string) {
    return this.db<DeviceRecord>("devices").where({ enrollment_code: enrollmentCode }).first();
  }

  async listDevices() {
    return this.db<DeviceRecord>("devices").orderBy("created_at", "desc");
  }

  async updateDeviceState(deviceId: string, state: DeviceState) {
    await this.db("devices").where({ device_id: deviceId }).update({
      state,
      updated_at: new Date(),
    });

    return this.findDeviceByDeviceId(deviceId);
  }

  async activateDevice(input: DeviceActivationInput) {
    const now = new Date();
    const device = await this.findDeviceByEnrollmentCode(input.enrollmentCode);

    if (!device) {
      return null;
    }

    await this.db("devices").where({ enrollment_code: input.enrollmentCode }).update({
      client_id: input.clientId ?? device.client_id,
      location_id: input.locationId ?? device.location_id,
      player_id: input.playerId ?? device.player_id,
      business_model: input.businessModel ?? device.business_model,
      mode: input.mode ?? device.mode,
      state: "identify_screens",
      activated_at: device.activated_at ?? now,
      updated_at: now,
    });

    return this.findDeviceByDeviceId(device.device_id);
  }

  async upsertDeviceScreens(deviceId: string, screens: DeviceScreenUpsertInput[]) {
    const now = new Date();

    for (const screen of screens) {
      const existing = await this.db<DeviceScreenRecord>("device_screens")
        .where({ device_id: deviceId, output_name: screen.outputName })
        .first();

      if (existing) {
        await this.db("device_screens")
          .where({ device_id: deviceId, output_name: screen.outputName })
          .update({
            resolution: screen.resolution,
            width: screen.width,
            height: screen.height,
            x: screen.x,
            y: screen.y,
            updated_at: now,
          });
        continue;
      }

      await this.db("device_screens").insert({
        id: randomUUID(),
        device_id: deviceId,
        output_name: screen.outputName,
        resolution: screen.resolution,
        width: screen.width,
        height: screen.height,
        x: screen.x,
        y: screen.y,
      });
    }

    await this.db("devices").where({ device_id: deviceId }).update({
      last_seen_at: now,
      updated_at: now,
    });
  }

  async listDeviceScreens(deviceId: string) {
    return this.db<DeviceScreenRecord>("device_screens").where({ device_id: deviceId }).orderBy("output_name", "asc");
  }

  async createHeartbeat(input: DeviceHeartbeatInput) {
    const now = new Date();

    await this.db("device_heartbeats").insert({
      id: randomUUID(),
      device_id: input.deviceId,
      state: input.state,
      mode: input.mode ?? null,
      agent_version: input.agentVersion ?? null,
      local_ip: input.localIp ?? null,
      payload_json: JSON.stringify(input.payload),
    });

    await this.db("devices").where({ device_id: input.deviceId }).update({
      last_seen_at: now,
      agent_version: input.agentVersion ?? undefined,
      local_ip: input.localIp ?? undefined,
      updated_at: now,
    });
  }

  async createEvent(deviceId: string, eventType: string, message: string, payload: unknown, severity = "info") {
    await this.db("device_events").insert({
      id: randomUUID(),
      device_id: deviceId,
      event_type: eventType,
      severity,
      message,
      payload_json: JSON.stringify(payload),
    });
  }

  async createConfigRequest(payload: DeviceConfigPayload) {
    const id = randomUUID();
    const record = {
      id,
      device_id: payload.device.device_id,
      enrollment_code: payload.device.enrollment_code,
      payload_json: JSON.stringify(payload),
    };

    await this.db("device_config_requests").insert(record);

    return this.findConfigRequestById(id);
  }

  async findConfigRequestById(id: string) {
    return this.db<DeviceConfigRequestRecord>("device_config_requests").where({ id }).first();
  }

  async findLatestConfigRequest() {
    return this.db<DeviceConfigRequestRecord>("device_config_requests").orderBy("received_at", "desc").first();
  }
}
