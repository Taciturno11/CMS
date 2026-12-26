import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "../../database/database.types";
import type {
  DeviceConfigPayload,
  DeviceConfigRequestRecord,
  DeviceContentAssignmentRecord,
  DeviceCaptureDeviceRecord,
  DeviceRecord,
  DeviceScreenRecord,
  DeviceState,
  DeviceTvConfigRecord,
  DeviceTvLiveDraftRecord,
  DeviceTvLiveEventRecord,
  TvLivePlaylistItemRecord,
  DeviceWithScreenCount,
  TvOverlayPosition,
  TvOverlayVisibilityMode,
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

type DeviceCaptureDeviceUpsertInput = {
  deviceId: string;
  captureId: string;
  devicePath?: string;
  name?: string;
};

type DeviceScreenLayoutInput = {
  outputName: string;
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

type DeviceContentAssignmentInput = {
  targetKey: string;
  contentType: "image" | "video";
  contentUrl: string;
  contentName: string;
  fitMode: "contain" | "cover" | "center";
};

type DeviceDetailsUpdateInput = {
  clientId?: string;
  locationId?: string;
  businessModel?: string;
  mode?: string;
  name?: string;
};

type DeviceTvConfigInput = {
  inputSource: string;
  inputWidth: number;
  inputHeight: number;
  inputFramerate: number;
  overlayEnabled: boolean;
  overlayPosition: TvOverlayPosition;
  overlaySizePercent: number;
  overlayLeftPercent: number;
  overlayBottomPercent: number;
  visibilityMode: TvOverlayVisibilityMode;
  visibleSeconds: number;
  hiddenSeconds: number;
  transitionSeconds: number;
  overlayPlaylistEnabled: boolean;
  overlayPlaylistItems: TvLivePlaylistItemRecord[];
};

type DeviceTvLiveDraftInput = DeviceTvConfigInput & {
  overlayContentType: "image" | "video" | null;
  overlayContentUrl: string | null;
  overlayContentName: string;
  overlayFitMode: "contain" | "cover" | "center";
  overlayPlaylistEnabled: boolean;
  overlayPlaylistItems: TvLivePlaylistItemRecord[];
  updatedBy?: string | null;
};

type DeviceTvLiveEventInput = {
  enabled: boolean;
  type: "birthday";
  contentType: "image" | "video" | null;
  contentSource: string | null;
  contentFit: "contain" | "cover" | "center";
  audioSource: string | null;
  captureVolume: number;
  musicVolume: number;
  position: "fullscreen";
  loop: boolean;
  updatedBy?: string | null;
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

  async findClientById(clientId: string) {
    return this.db<{ id: string }>("clients").where({ id: clientId }).first();
  }

  async findLocationById(locationId: string) {
    return this.db<{ id: string; client_id: string }>("locations").where({ id: locationId }).first();
  }

  async listDevices() {
    return this.db<DeviceRecord>("devices").orderBy("created_at", "desc");
  }

  async listDevicesByClientId(clientId: string) {
    return this.db<DeviceWithScreenCount>("devices")
      .select("devices.*")
      .select(this.db.raw("(SELECT COUNT(*) FROM device_screens WHERE device_screens.device_id = devices.device_id)::int AS screen_count"))
      .where({ client_id: clientId })
      .orderBy("created_at", "desc");
  }

  async listEventOperatorDevices(userId: string, clientId: string) {
    return this.db<DeviceWithScreenCount>("devices")
      .select("devices.*")
      .select(this.db.raw("(SELECT COUNT(*) FROM device_screens WHERE device_screens.device_id = devices.device_id)::int AS screen_count"))
      .join("user_locations", "user_locations.location_id", "devices.location_id")
      .where("user_locations.user_id", userId)
      .andWhere("devices.client_id", clientId)
      .andWhere("devices.business_model", "tv_publicidad")
      .andWhere("devices.mode", "tv_live")
      .orderBy("devices.created_at", "desc");
  }

  async userHasLocationAccess(userId: string, locationId: string) {
    const row = await this.db("user_locations").where({ user_id: userId, location_id: locationId }).first();
    return Boolean(row);
  }

  async findMediaAssetByFileName(fileName: string) {
    return this.db<{ file_name: string; client_id: string | null }>("media_assets")
      .select("file_name", "client_id")
      .where({ file_name: fileName })
      .first();
  }

  async deleteDevice(deviceId: string) {
    const existing = await this.findDeviceByDeviceId(deviceId);

    if (!existing) {
      return null;
    }

    await this.db.transaction(async (trx) => {
      await trx("device_content_assignments").where({ device_id: deviceId }).del();
      await trx("device_tv_configs").where({ device_id: deviceId }).del();
      await trx("device_tv_live_drafts").where({ device_id: deviceId }).del();
      await trx("device_tv_live_events").where({ device_id: deviceId }).del();
      await trx("device_heartbeats").where({ device_id: deviceId }).del();
      await trx("device_screens").where({ device_id: deviceId }).del();
      await trx("device_capture_devices").where({ device_id: deviceId }).del();
      await trx("device_events").where({ device_id: deviceId }).del();
      await trx("device_config_requests").where({ device_id: deviceId }).del();
      await trx("devices").where({ device_id: deviceId }).del();
    });

    return existing;
  }

  async unlinkDevice(deviceId: string) {
    const existing = await this.findDeviceByDeviceId(deviceId);

    if (!existing) {
      return null;
    }

    const now = new Date();

    await this.db.transaction(async (trx) => {
      await trx("device_content_assignments").where({ device_id: deviceId }).del();
      await trx("device_tv_configs").where({ device_id: deviceId }).del();
      await trx("device_tv_live_drafts").where({ device_id: deviceId }).del();
      await trx("device_tv_live_events").where({ device_id: deviceId }).del();
      await trx("device_screens").where({ device_id: deviceId }).del();
      await trx("device_capture_devices").where({ device_id: deviceId }).del();
      await trx("devices").where({ device_id: deviceId }).update({
        state: "provisioning",
        client_id: null,
        location_id: null,
        player_id: null,
        business_model: "menu_digital",
        mode: "individual",
        activated_at: null,
        updated_at: now,
      });
    });

    return this.findDeviceByDeviceId(deviceId);
  }

  async updateDeviceState(deviceId: string, state: DeviceState) {
    const now = new Date();

    await this.db.transaction(async (trx) => {
      await trx("devices").where({ device_id: deviceId }).update({
        state,
        updated_at: now,
      });
    });

    return this.findDeviceByDeviceId(deviceId);
  }

  async updateDeviceDetails(deviceId: string, input: DeviceDetailsUpdateInput) {
    const device = await this.findDeviceByDeviceId(deviceId);

    if (!device) {
      return null;
    }

    const now = new Date();
    const nextMode = input.mode ?? device.mode;

    await this.db.transaction(async (trx) => {
      await trx("devices").where({ device_id: deviceId }).update({
        client_id: input.clientId ?? device.client_id,
        location_id: input.locationId ?? device.location_id,
        player_id: input.name ?? device.player_id,
        business_model: input.businessModel ?? device.business_model,
        mode: nextMode,
        updated_at: now,
      });

      if (nextMode !== device.mode) {
        await trx("device_content_assignments").where({ device_id: deviceId }).del();
      }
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
      player_id: input.name ?? input.playerId ?? device.player_id,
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
    const reportedOutputs = screens.map((screen) => screen.outputName);

    await this.db.transaction(async (trx) => {
      for (const screen of screens) {
        const existing = await trx<DeviceScreenRecord>("device_screens")
          .where({ device_id: deviceId, output_name: screen.outputName })
          .first();

        if (existing) {
          const hardwareChanged =
            existing.resolution !== screen.resolution ||
            existing.width !== screen.width ||
            existing.height !== screen.height ||
            existing.detected_x !== screen.x ||
            existing.detected_y !== screen.y;

          await trx("device_screens")
            .where({ device_id: deviceId, output_name: screen.outputName })
            .update({
              resolution: screen.resolution,
              width: screen.width,
              height: screen.height,
              x: existing.is_confirmed ? existing.x : screen.x,
              y: existing.is_confirmed ? existing.y : screen.y,
              detected_x: screen.x,
              detected_y: screen.y,
              is_confirmed: existing.is_confirmed && !hardwareChanged,
              is_detected: true,
              last_reported_at: now,
              missing_since: null,
              updated_at: now,
            });
          continue;
        }

        await trx("device_screens").insert({
          id: randomUUID(),
          device_id: deviceId,
          output_name: screen.outputName,
          resolution: screen.resolution,
          width: screen.width,
          height: screen.height,
          x: screen.x,
          y: screen.y,
          detected_x: screen.x,
          detected_y: screen.y,
          is_detected: true,
          last_reported_at: now,
          missing_since: null,
          created_at: now,
          updated_at: now,
        });
      }

      const missingQuery = trx("device_screens").where({ device_id: deviceId, is_detected: true });
      if (reportedOutputs.length) {
        missingQuery.whereNotIn("output_name", reportedOutputs);
      }

      await missingQuery.update({
        is_detected: false,
        is_confirmed: false,
        missing_since: now,
        updated_at: now,
      });

      await trx("devices").where({ device_id: deviceId }).update({
        last_seen_at: now,
        updated_at: now,
      });
    });
  }

  async upsertDeviceCaptureDevices(deviceId: string, captureDevices: DeviceCaptureDeviceUpsertInput[]) {
    const now = new Date();
    const reportedCaptureIds = captureDevices.map((captureDevice) => captureDevice.captureId);

    await this.db.transaction(async (trx) => {
      for (const captureDevice of captureDevices) {
        const existing = await trx<DeviceCaptureDeviceRecord>("device_capture_devices")
          .where({ device_id: deviceId, capture_id: captureDevice.captureId })
          .first();

        if (existing) {
          await trx("device_capture_devices")
            .where({ device_id: deviceId, capture_id: captureDevice.captureId })
            .update({
              device_path: captureDevice.devicePath ?? null,
              name: captureDevice.name ?? null,
              is_detected: true,
              last_reported_at: now,
              missing_since: null,
              updated_at: now,
            });
          continue;
        }

        await trx("device_capture_devices").insert({
          id: randomUUID(),
          device_id: deviceId,
          capture_id: captureDevice.captureId,
          device_path: captureDevice.devicePath ?? null,
          name: captureDevice.name ?? null,
          is_detected: true,
          last_reported_at: now,
          missing_since: null,
          created_at: now,
          updated_at: now,
        });
      }

      const missingQuery = trx("device_capture_devices").where({ device_id: deviceId, is_detected: true });
      if (reportedCaptureIds.length) {
        missingQuery.whereNotIn("capture_id", reportedCaptureIds);
      }

      await missingQuery.update({
        is_detected: false,
        missing_since: now,
        updated_at: now,
      });

      await trx("devices").where({ device_id: deviceId }).update({
        last_seen_at: now,
        updated_at: now,
      });
    });
  }

  async listDeviceScreens(deviceId: string) {
    return this.db<DeviceScreenRecord>("device_screens").where({ device_id: deviceId }).orderBy("output_name", "asc");
  }

  async listDetectedDeviceScreens(deviceId: string) {
    return this.db<DeviceScreenRecord>("device_screens")
      .where({ device_id: deviceId, is_detected: true })
      .orderBy("output_name", "asc");
  }

  async listDeviceCaptureDevices(deviceId: string) {
    return this.db<DeviceCaptureDeviceRecord>("device_capture_devices").where({ device_id: deviceId }).orderBy("capture_id", "asc");
  }

  async updateDeviceScreenRotation(deviceId: string, screenId: string, rotation: number) {
    await this.db("device_screens").where({ id: screenId, device_id: deviceId }).update({
      rotation,
      updated_at: new Date(),
    });

    return this.db<DeviceScreenRecord>("device_screens").where({ id: screenId, device_id: deviceId }).first();
  }

  async updateDeviceScreensOrder(deviceId: string, outputOrder: string[]) {
    const screens = await this.listDeviceScreens(deviceId);
    const screenByOutput = new Map(screens.map((screen) => [screen.output_name, screen]));
    const now = new Date();
    let currentX = 0;

    await this.db.transaction(async (trx) => {
      for (const outputName of outputOrder) {
        const screen = screenByOutput.get(outputName);
        if (!screen) continue;

        await trx("device_screens").where({ id: screen.id, device_id: deviceId }).update({
          x: currentX,
          y: 0,
          updated_at: now,
        });

        currentX += screen.width;
      }

      await trx("devices").where({ device_id: deviceId }).update({
        updated_at: now,
      });
    });

    return this.listDeviceScreens(deviceId);
  }

  async updateDeviceScreensLayout(deviceId: string, screens: DeviceScreenLayoutInput[]) {
    const now = new Date();

    await this.db.transaction(async (trx) => {
      for (const screen of screens) {
        await trx("device_screens").where({ device_id: deviceId, output_name: screen.outputName }).update({
          x: screen.x,
          y: screen.y,
          is_confirmed: true,
          updated_at: now,
        });
      }

      await trx("devices").where({ device_id: deviceId }).update({
        updated_at: now,
      });
    });

    return this.listDeviceScreens(deviceId);
  }

  async listDeviceContentAssignments(deviceId: string) {
    return this.db<DeviceContentAssignmentRecord>("device_content_assignments").where({ device_id: deviceId }).orderBy("target_key", "asc");
  }

  async replaceDeviceContentAssignments(deviceId: string, assignments: DeviceContentAssignmentInput[]) {
    const now = new Date();

    await this.db.transaction(async (trx) => {
      await trx("device_content_assignments").where({ device_id: deviceId }).del();

      if (assignments.length) {
        await trx("device_content_assignments").insert(
          assignments.map((assignment) => ({
            id: randomUUID(),
            device_id: deviceId,
            target_key: assignment.targetKey,
            content_type: assignment.contentType,
            content_url: assignment.contentUrl,
            content_name: assignment.contentName,
            fit_mode: assignment.fitMode,
            created_at: now,
            updated_at: now,
          })),
        );
      }

      await trx("devices").where({ device_id: deviceId }).update({
        updated_at: now,
      });
    });

    return this.listDeviceContentAssignments(deviceId);
  }

  async publishDeviceTvLive(deviceId: string, tvConfig: DeviceTvConfigInput, assignment: DeviceContentAssignmentInput | null, updatedBy?: string | null) {
    const now = new Date();

    await this.db.transaction(async (trx) => {
      const existingTvConfig = await trx<DeviceTvConfigRecord>("device_tv_configs").where({ device_id: deviceId }).first();
      const tvConfigRecord = {
        input_source: tvConfig.inputSource,
        input_width: tvConfig.inputWidth,
        input_height: tvConfig.inputHeight,
        input_framerate: tvConfig.inputFramerate,
        overlay_enabled: tvConfig.overlayEnabled,
        overlay_position: tvConfig.overlayPosition,
        overlay_size_percent: tvConfig.overlaySizePercent,
        overlay_left_percent: tvConfig.overlayLeftPercent,
        overlay_bottom_percent: tvConfig.overlayBottomPercent,
        visibility_mode: tvConfig.visibilityMode,
        visible_seconds: tvConfig.visibleSeconds,
        hidden_seconds: tvConfig.hiddenSeconds,
        transition_seconds: tvConfig.transitionSeconds,
        overlay_playlist_enabled: tvConfig.overlayPlaylistEnabled,
        overlay_playlist_items: JSON.stringify(tvConfig.overlayPlaylistItems),
        updated_at: now,
      };

      if (existingTvConfig) {
        await trx("device_tv_configs").where({ device_id: deviceId }).update(tvConfigRecord);
      } else {
        await trx("device_tv_configs").insert({
          id: randomUUID(),
          device_id: deviceId,
          ...tvConfigRecord,
          created_at: now,
        });
      }

      await trx("device_content_assignments").where({ device_id: deviceId, target_key: "overlay" }).del();

      if (assignment) {
        await trx("device_content_assignments").insert({
          id: randomUUID(),
          device_id: deviceId,
          target_key: assignment.targetKey,
          content_type: assignment.contentType,
          content_url: assignment.contentUrl,
          content_name: assignment.contentName,
          fit_mode: assignment.fitMode,
          created_at: now,
          updated_at: now,
        });
      }

      const draftRecord = {
        input_source: tvConfig.inputSource,
        input_width: tvConfig.inputWidth,
        input_height: tvConfig.inputHeight,
        input_framerate: tvConfig.inputFramerate,
        overlay_enabled: tvConfig.overlayEnabled,
        overlay_position: tvConfig.overlayPosition,
        overlay_size_percent: tvConfig.overlaySizePercent,
        overlay_left_percent: tvConfig.overlayLeftPercent,
        overlay_bottom_percent: tvConfig.overlayBottomPercent,
        visibility_mode: tvConfig.visibilityMode,
        visible_seconds: tvConfig.visibleSeconds,
        hidden_seconds: tvConfig.hiddenSeconds,
        transition_seconds: tvConfig.transitionSeconds,
        overlay_content_type: assignment?.contentType ?? null,
        overlay_content_url: assignment?.contentUrl ?? null,
        overlay_content_name: assignment?.contentName ?? "",
        overlay_fit_mode: assignment?.fitMode ?? this.getDefaultFitMode(assignment?.contentType ?? "image"),
        overlay_playlist_enabled: tvConfig.overlayPlaylistEnabled,
        overlay_playlist_items: JSON.stringify(tvConfig.overlayPlaylistItems),
        updated_by: updatedBy ?? null,
        updated_at: now,
      };

      const existingDraft = await trx<DeviceTvLiveDraftRecord>("device_tv_live_drafts").where({ device_id: deviceId }).first();
      if (existingDraft) {
        await trx("device_tv_live_drafts").where({ device_id: deviceId }).update(draftRecord);
      } else {
        await trx("device_tv_live_drafts").insert({
          id: randomUUID(),
          device_id: deviceId,
          ...draftRecord,
          created_at: now,
        });
      }

      await trx("devices").where({ device_id: deviceId }).update({
        updated_at: now,
      });
    });

    return {
      tvConfig: await this.findDeviceTvConfig(deviceId),
      assignments: await this.listDeviceContentAssignments(deviceId),
      draft: await this.findDeviceTvLiveDraft(deviceId),
    };
  }

  async findDeviceTvLiveDraft(deviceId: string) {
    return this.db<DeviceTvLiveDraftRecord>("device_tv_live_drafts").where({ device_id: deviceId }).first();
  }

  async findDeviceTvLiveEvent(deviceId: string) {
    return this.db<DeviceTvLiveEventRecord>("device_tv_live_events").where({ device_id: deviceId }).first();
  }

  async upsertDeviceTvLiveEvent(deviceId: string, input: DeviceTvLiveEventInput) {
    const now = new Date();
    const existing = await this.findDeviceTvLiveEvent(deviceId);
    const record = {
      enabled: input.enabled,
      type: input.type,
      content_type: input.contentType,
      content_source: input.contentSource,
      content_fit: input.contentFit,
      audio_source: input.audioSource,
      capture_volume: input.captureVolume,
      music_volume: input.musicVolume,
      position: input.position,
      loop: input.loop,
      updated_by: input.updatedBy ?? null,
      updated_at: now,
    };

    if (existing) {
      await this.db("device_tv_live_events").where({ device_id: deviceId }).update(record);
    } else {
      await this.db("device_tv_live_events").insert({
        id: randomUUID(),
        device_id: deviceId,
        ...record,
        created_at: now,
      });
    }

    await this.db("devices").where({ device_id: deviceId }).update({
      updated_at: now,
    });

    return this.findDeviceTvLiveEvent(deviceId);
  }

  async upsertDeviceTvLiveDraft(deviceId: string, input: DeviceTvLiveDraftInput) {
    const now = new Date();
    const existing = await this.findDeviceTvLiveDraft(deviceId);
    const record = {
      input_source: input.inputSource,
      input_width: input.inputWidth,
      input_height: input.inputHeight,
      input_framerate: input.inputFramerate,
      overlay_enabled: input.overlayEnabled,
      overlay_position: input.overlayPosition,
      overlay_size_percent: input.overlaySizePercent,
      overlay_left_percent: input.overlayLeftPercent,
      overlay_bottom_percent: input.overlayBottomPercent,
      visibility_mode: input.visibilityMode,
      visible_seconds: input.visibleSeconds,
      hidden_seconds: input.hiddenSeconds,
      transition_seconds: input.transitionSeconds,
      overlay_playlist_enabled: input.overlayPlaylistEnabled,
      overlay_playlist_items: JSON.stringify(input.overlayPlaylistItems),
      overlay_content_type: input.overlayContentType,
      overlay_content_url: input.overlayContentUrl,
      overlay_content_name: input.overlayContentName,
      overlay_fit_mode: input.overlayFitMode,
      updated_by: input.updatedBy ?? null,
      updated_at: now,
    };

    if (existing) {
      await this.db("device_tv_live_drafts").where({ device_id: deviceId }).update(record);
    } else {
      await this.db("device_tv_live_drafts").insert({
        id: randomUUID(),
        device_id: deviceId,
        ...record,
        created_at: now,
      });
    }

    return this.findDeviceTvLiveDraft(deviceId);
  }

  async deleteDeviceTvLiveDraft(deviceId: string) {
    await this.db("device_tv_live_drafts").where({ device_id: deviceId }).del();
  }

  async findDeviceTvConfig(deviceId: string) {
    return this.db<DeviceTvConfigRecord>("device_tv_configs").where({ device_id: deviceId }).first();
  }

  async upsertDeviceTvConfig(deviceId: string, input: DeviceTvConfigInput) {
    const now = new Date();
    const existing = await this.findDeviceTvConfig(deviceId);
    const record = {
      input_source: input.inputSource,
      input_width: input.inputWidth,
      input_height: input.inputHeight,
      input_framerate: input.inputFramerate,
      overlay_enabled: input.overlayEnabled,
      overlay_position: input.overlayPosition,
      overlay_size_percent: input.overlaySizePercent,
      overlay_left_percent: input.overlayLeftPercent,
      overlay_bottom_percent: input.overlayBottomPercent,
      visibility_mode: input.visibilityMode,
      visible_seconds: input.visibleSeconds,
      hidden_seconds: input.hiddenSeconds,
      transition_seconds: input.transitionSeconds,
      overlay_playlist_enabled: input.overlayPlaylistEnabled,
      overlay_playlist_items: JSON.stringify(input.overlayPlaylistItems),
      updated_at: now,
    };

    if (existing) {
      await this.db("device_tv_configs").where({ device_id: deviceId }).update(record);
    } else {
      await this.db("device_tv_configs").insert({
        id: randomUUID(),
        device_id: deviceId,
        ...record,
        created_at: now,
      });
    }

    await this.db("devices").where({ device_id: deviceId }).update({
      updated_at: now,
    });

    return this.findDeviceTvConfig(deviceId);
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

  private getDefaultFitMode(contentType: "image" | "video") {
    return contentType === "image" ? "contain" : "cover";
  }
}
