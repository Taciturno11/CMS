import type { AuthenticatedRequestUser } from "../auth/auth.types";
import type { DeviceRepository } from "./device.repository";
import type {
  DeviceCaptureDeviceInput,
  DeviceConfigPayload,
  DeviceRecord,
  DeviceScreenInput,
  DeviceState,
  DeviceContentAssignmentRecord,
  DeviceTvConfigRecord,
  DeviceTvLiveDraftRecord,
  DeviceTvLiveEventRecord,
  TvLivePlaylistItemRecord,
  TvOverlayPosition,
  TvOverlayVisibilityMode,
} from "./device.types";

type CapabilitiesPayload = {
  device_id: string;
  screens?: DeviceScreenInput[];
  capture_devices?: DeviceCaptureDeviceInput[];
};

type StatusPayload = {
  device_id: string;
  state: string;
  mode?: string;
  agent_version?: string;
  local_ip?: string;
};

type ActivateDevicePayload = {
  enrollmentCode: string;
  clientId: string;
  locationId: string;
  playerId?: string;
  businessModel?: string;
  mode?: string;
  name?: string;
};

type UpdateDeviceDetailsPayload = {
  clientId?: string;
  locationId?: string;
  businessModel?: string;
  mode?: string;
  name?: string;
};

type ContentAssignmentPayload = {
  assignments: Array<{
    target_key: string;
    content_type: "image" | "video";
    content_url: string;
    content_name: string;
    fit_mode: "contain" | "cover" | "center";
  }>;
};

type TvConfigPayload = {
  input_source: string;
  input_width: number;
  input_height: number;
  input_framerate: number;
  overlay_enabled: boolean;
  overlay_position: TvOverlayPosition;
  overlay_size_percent: 20 | 25;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  visibility_mode: TvOverlayVisibilityMode;
  visible_seconds: number;
  hidden_seconds: number;
  transition_seconds: number;
  overlay_playlist_enabled: boolean;
  overlay_playlist_items: TvLivePlaylistItemPayload[];
};

type TvLivePlaylistItemPayload = {
  id: string;
  position: TvOverlayPosition;
  overlay_size_percent: 20 | 25;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  content_type: "image" | "video";
  content_url: string;
  content_name: string;
  fit_mode: "contain" | "cover" | "center";
  duration_seconds: number;
};

type TvLivePublishPayload = {
  tv_config: TvConfigPayload;
  content: ContentAssignmentPayload["assignments"][number] | null;
};

type TvLiveEditorSnapshot = {
  tv_config: TvConfigPayload;
  content: ContentAssignmentPayload["assignments"][number] | null;
};

type RuntimeContent = {
  type: string;
  source: string;
  fit: string;
};

type TvLiveEventPayload = {
  content?: {
    type?: unknown;
    source?: unknown;
    fit?: unknown;
  } | null;
  audio?: {
    source?: unknown;
    capture_volume?: unknown;
    music_volume?: unknown;
  } | null;
};

export class DeviceService {
  constructor(private readonly deviceRepository: DeviceRepository) {}

  async registerDevice(payload: unknown) {
    const deviceConfig = this.parseDeviceConfigPayload(payload);
    await this.deviceRepository.createConfigRequest(deviceConfig);

    const device = await this.deviceRepository.upsertRegisteredDevice({
      deviceId: deviceConfig.device.device_id,
      enrollmentCode: deviceConfig.device.enrollment_code || this.generateEnrollmentCode(),
    });

    await this.deviceRepository.createEvent(deviceConfig.device.device_id, "device_register", "Device register request recibido.", payload);

    return {
      state: device?.state ?? "provisioning",
    };
  }

  async getDeviceRuntimeConfig(deviceId: string) {
    if (!deviceId) {
      return { state: "provisioning" };
    }

    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device) {
      return { state: "provisioning" };
    }

    if (device.state === "identify_screens") {
      return {
        state: "identify_screens",
      };
    }

    if (device.state === "ready") {
      const screens = await this.deviceRepository.listDetectedDeviceScreens(device.device_id);

      if (!screens.length || !(await this.hasValidDevicePlacement(device))) {
        return {
          state: "identify_screens",
        };
      }

      const assignments = await this.deviceRepository.listDeviceContentAssignments(device.device_id);
      const assignmentByTarget = new Map(assignments.map((assignment) => [assignment.target_key, assignment]));
      const toContent = (targetKey: string): RuntimeContent | null => {
        const assignment = assignmentByTarget.get(targetKey);
        if (!assignment) return null;

        return {
          type: assignment.content_type,
          source: assignment.content_name || this.getSourceFromUrl(assignment.content_url),
          fit: assignment.fit_mode || this.getDefaultContentFitMode(assignment.content_type),
        };
      };

      if (device.mode === "videowall") {
        const orderedScreens = this.orderScreens(screens);
        return {
          state: "ready",
          business_model: device.business_model,
          mode: device.mode,
          layout: {
            wall: {
              grid: this.buildWallGrid(orderedScreens),
              order: orderedScreens.map((screen) => screen.output_name),
              screens: orderedScreens.map((screen) => screen.output_name),
            },
            content: toContent("videowall"),
          },
        };
      }

      if (device.business_model === "tv_publicidad" || device.mode === "tv_live") {
        const tvConfig = await this.deviceRepository.findDeviceTvConfig(device.device_id);
        const event = await this.deviceRepository.findDeviceTvLiveEvent(device.device_id);
        return {
          state: "ready",
          business_model: "tv_publicidad",
          mode: "tv",
          event: this.buildTvLiveEventRuntime(event),
          layout: {
            type: "single",
            input: this.buildTvInput(tvConfig),
            overlay: await this.buildTvOverlay(tvConfig, toContent("overlay")),
          },
        };
      }

      const orderedScreens = this.orderAgentScreens(screens);

      return {
        state: "ready",
        business_model: device.business_model,
        mode: "individual",
        layout: {
          order: orderedScreens.map((screen) => screen.output_name),
          screens: this.buildAgentScreensObject(orderedScreens, (screen) => toContent(screen.output_name)),
        },
      };
    }

    return {
      state: "provisioning",
    };
  }

  async receiveCapabilities(payload: unknown) {
    const capabilities = this.parseCapabilitiesPayload(payload);
    const device = await this.deviceRepository.findDeviceByDeviceId(capabilities.device_id);

    if (!device) {
      throw this.notFound("Device no registrado.");
    }

    if (capabilities.screens) {
      await this.deviceRepository.upsertDeviceScreens(
        capabilities.device_id,
        capabilities.screens.map((screen) => {
          const dimensions = this.parseResolution(screen.resolution);
          return {
            deviceId: capabilities.device_id,
            outputName: screen.output,
            resolution: screen.resolution,
            width: dimensions.width,
            height: dimensions.height,
            x: screen.x,
            y: screen.y,
          };
        }),
      );
    }

    if (capabilities.capture_devices) {
      await this.deviceRepository.upsertDeviceCaptureDevices(
        capabilities.device_id,
        capabilities.capture_devices.map((captureDevice) => ({
          deviceId: capabilities.device_id,
          captureId: captureDevice.id,
          devicePath: captureDevice.device,
          name: captureDevice.name,
        })),
      );
    }

    await this.deviceRepository.createEvent(capabilities.device_id, "device_capabilities", "Capabilities de hardware recibidas.", payload);

    return {
      status: "ok",
    };
  }

  async receiveStatus(payload: unknown) {
    const status = this.parseStatusPayload(payload);
    const device = await this.deviceRepository.findDeviceByDeviceId(status.device_id);

    if (!device) {
      throw this.notFound("Device no registrado.");
    }

    await this.deviceRepository.createHeartbeat({
      deviceId: status.device_id,
      state: status.state,
      mode: status.mode,
      agentVersion: status.agent_version,
      localIp: status.local_ip,
      payload,
    });

    return {
      status: "ok",
    };
  }

  async listDevices() {
    return {
      status: "ok",
      data: await this.deviceRepository.listDevices(),
    };
  }

  async listClientDevices(user: AuthenticatedRequestUser) {
    if (!user.clientId) {
      throw this.forbidden();
    }

    const devices =
      user.role === "operador_eventos"
        ? await this.deviceRepository.listEventOperatorDevices(user.userId, user.clientId)
        : user.role === "usuario_cliente"
          ? await this.deviceRepository.listDevicesByClientId(user.clientId)
          : null;

    if (!devices) {
      throw this.forbidden();
    }

    return {
      status: "ok",
      data: devices,
    };
  }

  async getClientDevice(user: AuthenticatedRequestUser, deviceId: string) {
    const device = await this.assertClientDeviceAccess(user, deviceId, user.role === "operador_eventos");
    if (user.role === "operador_eventos") {
      return {
        status: "ok",
        data: device,
      };
    }
    return this.getDevice(deviceId);
  }

  async ensureClientEventDeviceAccess(user: AuthenticatedRequestUser, deviceId: string) {
    await this.assertClientDeviceAccess(user, deviceId, true);
  }

  async updateClientDeviceContent(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.updateDeviceContent(deviceId, payload);
  }

  async updateClientDeviceScreen(user: AuthenticatedRequestUser, deviceId: string, screenId: string, payload: unknown) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.updateDeviceScreen(deviceId, screenId, payload);
  }

  async updateClientDeviceScreensLayout(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.updateDeviceScreensLayout(deviceId, payload);
  }

  async updateClientDeviceScreensOrder(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.updateDeviceScreensOrder(deviceId, payload);
  }

  async updateClientDeviceTvConfig(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.updateDeviceTvConfig(deviceId, payload);
  }

  async getClientDeviceTvLiveEditorState(user: AuthenticatedRequestUser, deviceId: string) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.getDeviceTvLiveEditorState(deviceId);
  }

  async saveClientDeviceTvLiveDraft(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.saveDeviceTvLiveDraft(deviceId, payload, user.userId);
  }

  async publishClientDeviceTvLive(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.publishDeviceTvLive(deviceId, payload, user.userId);
  }

  async discardClientDeviceTvLiveDraft(user: AuthenticatedRequestUser, deviceId: string) {
    await this.assertClientOwnsDevice(user, deviceId);
    return this.discardDeviceTvLiveDraft(deviceId);
  }

  async getClientDeviceTvLiveEvent(user: AuthenticatedRequestUser, deviceId: string) {
    await this.assertClientDeviceAccess(user, deviceId, true);
    return this.getDeviceTvLiveEvent(deviceId);
  }

  async saveClientDeviceTvLiveEvent(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientDeviceAccess(user, deviceId, true);
    await this.assertClientEventMediaAccess(user, deviceId, payload);
    return this.saveDeviceTvLiveEvent(deviceId, payload, user.userId);
  }

  async launchClientDeviceTvLiveEvent(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    await this.assertClientDeviceAccess(user, deviceId, true);
    await this.assertClientEventMediaAccess(user, deviceId, payload);
    return this.launchDeviceTvLiveEvent(deviceId, payload, user.userId);
  }

  async stopClientDeviceTvLiveEvent(user: AuthenticatedRequestUser, deviceId: string, _payload: unknown) {
    await this.assertClientDeviceAccess(user, deviceId, true);
    return this.stopDeviceTvLiveEvent(deviceId, undefined, user.userId);
  }

  async getDevice(deviceId: string) {
    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    return {
      status: "ok",
      data: {
        ...device,
        screens: await this.deviceRepository.listDeviceScreens(device.device_id),
        capture_devices: await this.deviceRepository.listDeviceCaptureDevices(device.device_id),
        content_assignments: await this.deviceRepository.listDeviceContentAssignments(device.device_id),
        tv_config: await this.deviceRepository.findDeviceTvConfig(device.device_id),
      },
    };
  }

  async deleteDevice(deviceId: string) {
    const device = await this.deviceRepository.deleteDevice(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    return {
      status: "ok",
      data: device,
    };
  }

  async unlinkDevice(deviceId: string) {
    const device = await this.deviceRepository.unlinkDevice(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    await this.deviceRepository.createEvent(deviceId, "device_unlink", "Device desvinculado desde CMS.", {
      state: "provisioning",
    });

    return {
      status: "ok",
      data: device,
    };
  }

  async activateDevice(payload: unknown) {
    const activation = this.parseActivatePayload(payload);
    await this.assertValidClientLocation(activation.clientId, activation.locationId, "Cliente o sede invalida.");

    const device = await this.deviceRepository.activateDevice(activation);

    if (!device) {
      throw this.notFound("Enrollment code no encontrado.");
    }

    await this.deviceRepository.createEvent(device.device_id, "device_activate", "Device activado desde CMS.", payload);

    return {
      status: "ok",
      data: device,
    };
  }

  async updateDeviceState(deviceId: string, state: DeviceState) {
    if (!["provisioning", "identify_screens", "ready"].includes(state)) {
      throw this.badRequest("state invalido.");
    }

    const currentDevice = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!currentDevice) {
      throw this.notFound("Device no encontrado.");
    }

    if (state === "ready") {
      const readyError = "No se puede marcar como listo sin cliente, sede y pantallas detectadas.";
      await this.assertValidDevicePlacement(currentDevice, readyError);

      const screens = await this.deviceRepository.listDetectedDeviceScreens(deviceId);
      if (!screens.length) {
        throw this.badRequest(readyError);
      }
    }

    const device = await this.deviceRepository.updateDeviceState(deviceId, state);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    await this.deviceRepository.createEvent(deviceId, "device_state_update", `Device cambio a ${state}.`, { state });

    return {
      status: "ok",
      data: device,
    };
  }

  async updateDeviceDetails(deviceId: string, payload: unknown) {
    const details = this.parseUpdateDeviceDetailsPayload(payload);
    const currentDevice = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!currentDevice) {
      throw this.notFound("Device no encontrado.");
    }

    if (details.clientId !== undefined || details.locationId !== undefined) {
      const nextClientId = details.clientId ?? currentDevice.client_id;
      const nextLocationId = details.locationId ?? currentDevice.location_id;
      await this.assertValidClientLocation(nextClientId, nextLocationId, "Cliente o sede invalida.");
    }

    const device = await this.deviceRepository.updateDeviceDetails(deviceId, details);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    await this.deviceRepository.createEvent(deviceId, "device_details_update", "Detalle del device actualizado desde CMS.", payload);

    return {
      status: "ok",
      data: device,
    };
  }

  async updateDeviceScreen(deviceId: string, screenId: string, payload: unknown) {
    const rotation = this.parseRotationPayload(payload);
    const screen = await this.deviceRepository.updateDeviceScreenRotation(deviceId, screenId, rotation);

    if (!screen) {
      throw this.notFound("Pantalla no encontrada.");
    }

    await this.deviceRepository.createEvent(deviceId, "device_screen_update", "Rotacion de pantalla actualizada.", { screenId, rotation });

    return {
      status: "ok",
      data: screen,
    };
  }

  async updateDeviceScreensOrder(deviceId: string, payload: unknown) {
    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    const screens = await this.deviceRepository.listDetectedDeviceScreens(deviceId);
    const order = this.parseScreensOrderPayload(payload);
    const existingOutputs = new Set(screens.map((screen) => screen.output_name));

    if (order.length !== screens.length || order.some((outputName) => !existingOutputs.has(outputName))) {
      throw this.badRequest("order debe incluir todas las pantallas detectadas del device.");
    }

    const updatedScreens = await this.deviceRepository.updateDeviceScreensOrder(deviceId, order);
    await this.deviceRepository.createEvent(deviceId, "device_screens_order_update", "Orden de pantallas actualizado desde CMS.", { order });

    return {
      status: "ok",
      data: updatedScreens,
    };
  }

  async updateDeviceScreensLayout(deviceId: string, payload: unknown) {
    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    const currentScreens = await this.deviceRepository.listDetectedDeviceScreens(deviceId);
    const layout = this.parseScreensLayoutPayload(payload);
    const existingOutputs = new Set(currentScreens.map((screen) => screen.output_name));

    if (layout.length !== currentScreens.length || layout.some((screen) => !existingOutputs.has(screen.output_name))) {
      throw this.badRequest("screens debe incluir todas las pantallas detectadas del device.");
    }

    const updatedScreens = await this.deviceRepository.updateDeviceScreensLayout(
      deviceId,
      layout.map((screen) => ({
        outputName: screen.output_name,
        x: screen.x,
        y: screen.y,
      })),
    );

    await this.deviceRepository.createEvent(deviceId, "device_screens_layout_update", "Layout de pantallas actualizado desde CMS.", { screens: layout });

    return {
      status: "ok",
      data: updatedScreens,
    };
  }

  async updateDeviceContent(deviceId: string, payload: unknown) {
    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    if (device.state !== "ready") {
      throw this.badRequest("El device debe estar en ready para asignar contenido.");
    }

    const parsed = this.parseContentAssignmentsPayload(payload);
    const screens = await this.deviceRepository.listDetectedDeviceScreens(deviceId);

    if (!screens.length) {
      throw this.badRequest("No se puede asignar contenido sin pantallas detectadas.");
    }

    const validTargets = new Set<string>();

    if (device.mode === "individual") {
      for (const screen of screens) {
        validTargets.add(screen.output_name);
      }
    } else if (device.mode === "videowall") {
      validTargets.add("videowall");
    } else if (device.business_model === "tv_publicidad" || device.mode === "tv_live") {
      validTargets.add("overlay");
    }

    for (const assignment of parsed.assignments) {
      if (!validTargets.has(assignment.target_key)) {
        throw this.badRequest(`target_key no permitido para mode ${device.mode}.`);
      }
    }

    const assignments = await this.deviceRepository.replaceDeviceContentAssignments(
      deviceId,
      parsed.assignments.map((assignment) => ({
        targetKey: assignment.target_key,
        contentType: assignment.content_type,
        contentUrl: assignment.content_url,
        contentName: assignment.content_name,
        fitMode: assignment.fit_mode,
      })),
    );

    await this.deviceRepository.createEvent(deviceId, "device_content_update", "Contenido del device actualizado.", payload);

    return {
      status: "ok",
      data: assignments,
    };
  }

  async updateDeviceTvConfig(deviceId: string, payload: unknown) {
    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    if (device.business_model !== "tv_publicidad" && device.mode !== "tv_live") {
      throw this.badRequest("El device debe ser tv_publicidad para configurar TV.");
    }

    const parsed = this.parseTvConfigPayload(payload);
    const tvConfig = await this.deviceRepository.upsertDeviceTvConfig(deviceId, {
      inputSource: parsed.input_source,
      inputWidth: parsed.input_width,
      inputHeight: parsed.input_height,
      inputFramerate: parsed.input_framerate,
      overlayEnabled: parsed.overlay_enabled,
      overlayPosition: parsed.overlay_position,
      overlaySizePercent: parsed.overlay_size_percent,
      overlayLeftPercent: parsed.overlay_left_percent,
      overlayBottomPercent: parsed.overlay_bottom_percent,
      visibilityMode: parsed.visibility_mode,
      visibleSeconds: parsed.visible_seconds,
      hiddenSeconds: parsed.hidden_seconds,
      transitionSeconds: parsed.transition_seconds,
      overlayPlaylistEnabled: parsed.overlay_playlist_enabled,
      overlayPlaylistItems: parsed.overlay_playlist_items,
    });

    await this.deviceRepository.createEvent(deviceId, "device_tv_config_update", "Configuracion TV + publicidad actualizada.", payload);

    return {
      status: "ok",
      data: tvConfig,
    };
  }

  async getDeviceTvLiveEditorState(deviceId: string) {
    await this.assertTvLiveDevice(deviceId);

    const published = await this.getPublishedTvLiveSnapshot(deviceId);
    const draftRecord = await this.deviceRepository.findDeviceTvLiveDraft(deviceId);
    const draft = draftRecord ? this.snapshotFromDraftRecord(draftRecord) : published;

    return {
      status: "ok",
      data: {
        published,
        draft,
        has_draft: Boolean(draftRecord),
        has_unpublished_changes: !this.areTvLiveSnapshotsEqual(published, draft),
      },
    };
  }

  async saveDeviceTvLiveDraft(deviceId: string, payload: unknown, userId?: string | null) {
    await this.assertTvLiveDevice(deviceId);
    const parsed = this.parseTvLivePublishPayload(payload);

    if (parsed.content && parsed.content.target_key !== "overlay") {
      throw this.badRequest("TV Live solo permite target_key overlay.");
    }

    await this.deviceRepository.upsertDeviceTvLiveDraft(deviceId, this.toDraftInput(parsed, userId));
    await this.deviceRepository.createEvent(deviceId, "device_tv_live_draft_save", "Borrador TV Live guardado.", {
      tv_config: parsed.tv_config,
      content: parsed.content,
    });

    return this.getDeviceTvLiveEditorState(deviceId);
  }

  async discardDeviceTvLiveDraft(deviceId: string) {
    await this.assertTvLiveDevice(deviceId);
    await this.deviceRepository.deleteDeviceTvLiveDraft(deviceId);
    await this.deviceRepository.createEvent(deviceId, "device_tv_live_draft_discard", "Borrador TV Live descartado.", {});

    return this.getDeviceTvLiveEditorState(deviceId);
  }

  async publishDeviceTvLive(deviceId: string, payload: unknown, userId?: string | null) {
    const device = await this.assertTvLiveDevice(deviceId);
    const parsed = await this.resolveTvLivePublishPayload(deviceId, payload);

    if (device.state !== "ready") {
      throw this.badRequest("El device debe estar en ready para publicar TV Live.");
    }

    const screens = await this.deviceRepository.listDetectedDeviceScreens(deviceId);
    if (!screens.length) {
      throw this.badRequest("No se puede publicar TV Live sin pantallas detectadas.");
    }

    if (parsed.tv_config.overlay_enabled && parsed.tv_config.overlay_playlist_enabled && !parsed.tv_config.overlay_playlist_items.length) {
      throw this.badRequest("La playlist requiere al menos un item.");
    }

    if (parsed.tv_config.overlay_enabled && !parsed.tv_config.overlay_playlist_enabled && !parsed.content) {
      throw this.badRequest("Selecciona una imagen o video para publicar el overlay.");
    }

    if (parsed.content && parsed.content.target_key !== "overlay") {
      throw this.badRequest("TV Live solo permite target_key overlay.");
    }

    const result = await this.deviceRepository.publishDeviceTvLive(
      deviceId,
      {
        inputSource: parsed.tv_config.input_source,
        inputWidth: parsed.tv_config.input_width,
        inputHeight: parsed.tv_config.input_height,
        inputFramerate: parsed.tv_config.input_framerate,
        overlayEnabled: parsed.tv_config.overlay_enabled,
        overlayPosition: parsed.tv_config.overlay_position,
        overlaySizePercent: parsed.tv_config.overlay_size_percent,
        overlayLeftPercent: parsed.tv_config.overlay_left_percent,
        overlayBottomPercent: parsed.tv_config.overlay_bottom_percent,
        visibilityMode: parsed.tv_config.visibility_mode,
        visibleSeconds: parsed.tv_config.visible_seconds,
        hiddenSeconds: parsed.tv_config.hidden_seconds,
        transitionSeconds: parsed.tv_config.transition_seconds,
        overlayPlaylistEnabled: parsed.tv_config.overlay_playlist_enabled,
        overlayPlaylistItems: parsed.tv_config.overlay_playlist_items,
      },
      parsed.content
        ? {
            targetKey: parsed.content.target_key,
            contentType: parsed.content.content_type,
            contentUrl: parsed.content.content_url,
            contentName: parsed.content.content_name,
            fitMode: parsed.content.fit_mode,
          }
        : null,
      userId,
    );

    await this.deviceRepository.createEvent(deviceId, "device_tv_live_publish", "Configuracion TV Live y contenido publicados.", {
      tv_config: parsed.tv_config,
      content: parsed.content,
    });

    return {
      status: "ok",
      data: {
        ...result,
        editor_state: (await this.getDeviceTvLiveEditorState(device.device_id)).data,
      },
    };
  }

  async getDeviceTvLiveEvent(deviceId: string) {
    await this.assertTvLiveDevice(deviceId);
    const event = await this.deviceRepository.findDeviceTvLiveEvent(deviceId);

    return {
      status: "ok",
      data: this.tvLiveEventResponse(event),
    };
  }

  async saveDeviceTvLiveEvent(deviceId: string, payload: unknown, userId?: string | null) {
    await this.assertTvLiveDevice(deviceId);
    const existing = await this.deviceRepository.findDeviceTvLiveEvent(deviceId);
    const parsed = this.parseTvLiveEventPayload(payload, existing, Boolean(existing?.enabled), false);
    const event = await this.deviceRepository.upsertDeviceTvLiveEvent(deviceId, {
      ...parsed,
      updatedBy: userId ?? null,
    });

    await this.deviceRepository.createEvent(deviceId, "device_tv_live_event_save", "Evento temporal TV Live guardado.", this.tvLiveEventResponse(event));

    return {
      status: "ok",
      data: this.tvLiveEventResponse(event),
    };
  }

  async launchDeviceTvLiveEvent(deviceId: string, payload: unknown, userId?: string | null) {
    const device = await this.assertTvLiveDevice(deviceId);
    if (device.state !== "ready") {
      throw this.badRequest("El device debe estar en ready para lanzar el evento.");
    }

    const screens = await this.deviceRepository.listDetectedDeviceScreens(deviceId);
    if (!screens.length) {
      throw this.badRequest("No se puede lanzar evento sin pantallas detectadas.");
    }

    const existing = await this.deviceRepository.findDeviceTvLiveEvent(deviceId);
    const parsed = this.parseTvLiveEventPayload(payload, existing, true, true);
    const event = await this.deviceRepository.upsertDeviceTvLiveEvent(deviceId, {
      ...parsed,
      updatedBy: userId ?? null,
    });

    await this.deviceRepository.createEvent(deviceId, "device_tv_live_event_launch", "Evento temporal TV Live lanzado.", this.tvLiveEventResponse(event));

    return {
      status: "ok",
      data: this.tvLiveEventResponse(event),
    };
  }

  async stopDeviceTvLiveEvent(deviceId: string, payload: unknown, userId?: string | null) {
    await this.assertTvLiveDevice(deviceId);
    const existing = await this.deviceRepository.findDeviceTvLiveEvent(deviceId);
    const parsed = this.parseTvLiveEventPayload(payload, existing, false, false);
    const event = await this.deviceRepository.upsertDeviceTvLiveEvent(deviceId, {
      ...parsed,
      updatedBy: userId ?? null,
    });

    await this.deviceRepository.createEvent(deviceId, "device_tv_live_event_stop", "Evento temporal TV Live detenido.", this.tvLiveEventResponse(event));

    return {
      status: "ok",
      data: this.tvLiveEventResponse(event),
    };
  }

  async receiveDeviceConfig(payload: unknown) {
    const deviceConfig = this.parseDeviceConfigPayload(payload);
    const record = await this.deviceRepository.createConfigRequest(deviceConfig);

    return {
      status: "ok",
      received: true,
      message: "Device config recibido por CMS.",
      data: {
        request_id: record?.id,
        device_id: record?.device_id ?? "",
        enrollment_code: record?.enrollment_code ?? "",
        received_at: record?.received_at,
      },
    };
  }

  async getLatestDeviceConfigRequest() {
    const record = await this.deviceRepository.findLatestConfigRequest();

    if (!record) {
      return {
        status: "empty",
        data: null,
      };
    }

    return {
      status: "ok",
      data: {
        request_id: record.id,
        device_id: record.device_id,
        enrollment_code: record.enrollment_code,
        payload: JSON.parse(record.payload_json),
        received_at: record.received_at,
      },
    };
  }

  private parseDeviceConfigPayload(payload: unknown): DeviceConfigPayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const device = (payload as { device?: unknown }).device;

    if (!device || typeof device !== "object" || Array.isArray(device)) {
      throw this.badRequest("Payload debe incluir device.");
    }

    const deviceId = (device as { device_id?: unknown }).device_id;
    const enrollmentCode = (device as { enrollment_code?: unknown }).enrollment_code;

    if (typeof deviceId !== "string" || !deviceId.trim()) {
      throw this.badRequest("device.device_id debe ser string no vacio.");
    }

    if (typeof enrollmentCode !== "string") {
      throw this.badRequest("device.enrollment_code debe ser string.");
    }

    return {
      device: {
        device_id: deviceId.trim(),
        enrollment_code: enrollmentCode.trim(),
      },
    };
  }

  private parseCapabilitiesPayload(payload: unknown): CapabilitiesPayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const body = payload as { device_id?: unknown; screens?: unknown; capture_devices?: unknown };

    if (typeof body.device_id !== "string" || !body.device_id.trim()) {
      throw this.badRequest("device_id debe ser string no vacio.");
    }

    if (body.screens !== undefined && !Array.isArray(body.screens)) {
      throw this.badRequest("screens debe ser array.");
    }

    if (body.capture_devices !== undefined && !Array.isArray(body.capture_devices)) {
      throw this.badRequest("capture_devices debe ser array.");
    }

    const screens = body.screens?.map((screen) => this.parseScreenInput(screen));
    const captureDevices = body.capture_devices?.map((captureDevice) => this.parseCaptureDeviceInput(captureDevice));

    if (screens) {
      this.assertUnique(screens.map((screen) => screen.output), "screens no debe contener outputs duplicados.");
    }

    if (captureDevices) {
      this.assertUnique(captureDevices.map((captureDevice) => captureDevice.id), "capture_devices no debe contener ids duplicados.");
    }

    return {
      device_id: body.device_id.trim(),
      screens,
      capture_devices: captureDevices,
    };
  }

  private parseScreenInput(screen: unknown): DeviceScreenInput {
    if (!screen || typeof screen !== "object" || Array.isArray(screen)) {
      throw this.badRequest("Cada screen debe ser objeto.");
    }

    const item = screen as { output?: unknown; resolution?: unknown; x?: unknown; y?: unknown };

    if (typeof item.output !== "string" || !item.output.trim()) {
      throw this.badRequest("screen.output debe ser string no vacio.");
    }

    if (typeof item.resolution !== "string" || !/^\d+x\d+$/.test(item.resolution)) {
      throw this.badRequest("screen.resolution debe tener formato 1920x1080.");
    }

    if (typeof item.x !== "number" || typeof item.y !== "number") {
      throw this.badRequest("screen.x y screen.y deben ser numeros.");
    }

    return {
      output: item.output.trim(),
      resolution: item.resolution,
      x: item.x,
      y: item.y,
    };
  }

  private parseCaptureDeviceInput(captureDevice: unknown): DeviceCaptureDeviceInput {
    if (!captureDevice || typeof captureDevice !== "object" || Array.isArray(captureDevice)) {
      throw this.badRequest("Cada capture_device debe ser objeto.");
    }

    const item = captureDevice as { id?: unknown; device?: unknown; name?: unknown };

    if (typeof item.id !== "string" || !item.id.trim()) {
      throw this.badRequest("capture_device.id debe ser string no vacio.");
    }

    return {
      id: item.id.trim(),
      device: typeof item.device === "string" && item.device.trim() ? item.device.trim() : undefined,
      name: typeof item.name === "string" && item.name.trim() ? item.name.trim() : undefined,
    };
  }

  private parseStatusPayload(payload: unknown): StatusPayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const body = payload as {
      device_id?: unknown;
      state?: unknown;
      mode?: unknown;
      agent_version?: unknown;
      local_ip?: unknown;
    };

    if (typeof body.device_id !== "string" || !body.device_id.trim()) {
      throw this.badRequest("device_id debe ser string no vacio.");
    }

    if (typeof body.state !== "string" || !body.state.trim()) {
      throw this.badRequest("state debe ser string no vacio.");
    }

    return {
      device_id: body.device_id.trim(),
      state: body.state.trim(),
      mode: typeof body.mode === "string" ? body.mode : undefined,
      agent_version: typeof body.agent_version === "string" ? body.agent_version : undefined,
      local_ip: typeof body.local_ip === "string" ? body.local_ip : undefined,
    };
  }

  private parseActivatePayload(payload: unknown): ActivateDevicePayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const body = payload as {
      enrollment_code?: unknown;
      client_id?: unknown;
      location_id?: unknown;
      player_id?: unknown;
      business_model?: unknown;
      mode?: unknown;
      name?: unknown;
    };

    if (typeof body.enrollment_code !== "string" || !body.enrollment_code.trim()) {
      throw this.badRequest("enrollment_code debe ser string no vacio.");
    }

    const clientId = this.parseRequiredString(body.client_id, "client_id debe ser string no vacio.");
    const locationId = this.parseRequiredString(body.location_id, "location_id debe ser string no vacio.");

    return {
      enrollmentCode: body.enrollment_code.trim(),
      clientId,
      locationId,
      playerId: this.parseOptionalString(body.player_id, "player_id debe ser string no vacio."),
      businessModel: this.parseOptionalString(body.business_model, "business_model debe ser string no vacio."),
      mode: this.parseOptionalString(body.mode, "mode debe ser string no vacio."),
      name: this.parseOptionalString(body.name, "name debe ser string no vacio."),
    };
  }

  private parseUpdateDeviceDetailsPayload(payload: unknown): UpdateDeviceDetailsPayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const body = payload as {
      client_id?: unknown;
      location_id?: unknown;
      business_model?: unknown;
      mode?: unknown;
      name?: unknown;
    };

    const businessModel = typeof body.business_model === "string" ? body.business_model.trim() : undefined;
    const mode = typeof body.mode === "string" ? body.mode.trim() : undefined;

    if (businessModel && !["menu_digital", "tv_publicidad"].includes(businessModel)) {
      throw this.badRequest("business_model invalido.");
    }

    if (mode && !["individual", "videowall", "tv_live"].includes(mode)) {
      throw this.badRequest("mode invalido.");
    }

    if (businessModel === "tv_publicidad" && mode && mode !== "tv_live") {
      throw this.badRequest("tv_publicidad solo permite mode tv_live.");
    }

    if (businessModel === "menu_digital" && mode === "tv_live") {
      throw this.badRequest("menu_digital no permite mode tv_live.");
    }

    return {
      clientId: this.parseOptionalString(body.client_id, "client_id debe ser string no vacio."),
      locationId: this.parseOptionalString(body.location_id, "location_id debe ser string no vacio."),
      businessModel,
      mode,
      name: this.parseOptionalString(body.name, "name debe ser string no vacio."),
    };
  }

  private parseContentAssignmentsPayload(payload: unknown): ContentAssignmentPayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const assignments = (payload as { assignments?: unknown }).assignments;

    if (!Array.isArray(assignments)) {
      throw this.badRequest("assignments debe ser array.");
    }

    return {
      assignments: assignments.map((assignment) => this.parseContentAssignment(assignment)),
    };
  }

  private parseContentAssignment(assignment: unknown): ContentAssignmentPayload["assignments"][number] {
    if (!assignment || typeof assignment !== "object" || Array.isArray(assignment)) {
      throw this.badRequest("Cada assignment debe ser objeto.");
    }

    const item = assignment as {
      target_key?: unknown;
      content_type?: unknown;
      content_url?: unknown;
      content_name?: unknown;
      fit_mode?: unknown;
    };

    if (typeof item.target_key !== "string" || !item.target_key.trim()) {
      throw this.badRequest("target_key debe ser string no vacio.");
    }

    if (item.content_type !== "image" && item.content_type !== "video") {
      throw this.badRequest("content_type debe ser image o video.");
    }

    if (typeof item.content_url !== "string" || !item.content_url.trim()) {
      throw this.badRequest("content_url debe ser string no vacio.");
    }

    return {
      target_key: item.target_key.trim(),
      content_type: item.content_type,
      content_url: item.content_url.trim(),
      content_name: typeof item.content_name === "string" ? item.content_name.trim() : "",
      fit_mode: this.parseContentFitMode(item.fit_mode, item.content_type),
    };
  }

  private parseContentFitMode(value: unknown, contentType: "image" | "video") {
    if (value === undefined || value === null || value === "") {
      return this.getDefaultContentFitMode(contentType);
    }

    if (value === "contain" || value === "cover" || value === "center") {
      return value;
    }

    throw this.badRequest("fit_mode debe ser contain, cover o center.");
  }

  private getDefaultContentFitMode(contentType: "image" | "video") {
    return contentType === "image" ? "contain" : "cover";
  }

  private parseTvConfigPayload(payload: unknown): TvConfigPayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const body = payload as Record<string, unknown>;
    const overlayPosition = typeof body.overlay_position === "string" ? body.overlay_position : "bottom";
    const visibilityMode = typeof body.visibility_mode === "string" ? body.visibility_mode : "permanent";

    if (!["bottom", "top", "left", "right", "L"].includes(overlayPosition)) {
      throw this.badRequest("overlay_position invalido.");
    }

    if (!["permanent", "timed"].includes(visibilityMode)) {
      throw this.badRequest("visibility_mode invalido.");
    }

    const inputWidth = this.parsePositiveNumber(body.input_width, 1280);
    const inputHeight = this.parsePositiveNumber(body.input_height, 720);
    const inputFramerate = this.parsePositiveNumber(body.input_framerate, 30);
    const overlaySizePercent = this.parseAllowedPercent(body.overlay_size_percent, 25);
    const overlayLeftPercent = this.parsePositiveNumber(body.overlay_left_percent, 20);
    const overlayBottomPercent = this.parsePositiveNumber(body.overlay_bottom_percent, 25);
    const overlayEnabled = Boolean(body.overlay_enabled);
    const overlayPlaylistEnabled = Boolean(body.overlay_playlist_enabled);
    const overlayPlaylistItems = this.parseTvLivePlaylistItems(body.overlay_playlist_items);

    if (overlayPosition === "L" && (overlayLeftPercent > 50 || overlayBottomPercent > 50)) {
      throw this.badRequest("overlay_left_percent y overlay_bottom_percent deben estar entre 1 y 50 para Forma L.");
    }

    if (overlayEnabled && overlayPlaylistEnabled && !overlayPlaylistItems.length) {
      throw this.badRequest("La playlist requiere al menos un item.");
    }

    return {
      input_source: typeof body.input_source === "string" && body.input_source.trim() ? body.input_source.trim() : "hdmi_capture_1",
      input_width: inputWidth,
      input_height: inputHeight,
      input_framerate: inputFramerate,
      overlay_enabled: overlayEnabled,
      overlay_position: overlayPosition as TvOverlayPosition,
      overlay_size_percent: overlaySizePercent,
      overlay_left_percent: overlayLeftPercent,
      overlay_bottom_percent: overlayBottomPercent,
      visibility_mode: visibilityMode as TvOverlayVisibilityMode,
      visible_seconds: this.parsePositiveNumber(body.visible_seconds, 120),
      hidden_seconds: this.parseNonNegativeNumber(body.hidden_seconds, 30),
      transition_seconds: this.parseNonNegativeNumber(body.transition_seconds, 1),
      overlay_playlist_enabled: overlayPlaylistEnabled,
      overlay_playlist_items: overlayPlaylistItems,
    };
  }

  private parseTvLivePlaylistItems(value: unknown): TvLivePlaylistItemPayload[] {
    if (value === undefined || value === null || value === "") {
      return [];
    }

    if (!Array.isArray(value)) {
      throw this.badRequest("overlay_playlist_items debe ser array.");
    }

    return value.map((item, index) => this.parseTvLivePlaylistItem(item, index));
  }

  private parseTvLivePlaylistItem(item: unknown, index: number): TvLivePlaylistItemPayload {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw this.badRequest("Cada item de playlist debe ser objeto.");
    }

    const body = item as Record<string, unknown>;
    const position = typeof body.position === "string" ? body.position : "";
    const contentType = body.content_type;
    const contentUrl = body.content_url;
    const overlaySizePercent = this.parseAllowedPercent(body.overlay_size_percent, 25);
    const overlayLeftPercent = this.parsePositiveNumber(body.overlay_left_percent, 20);
    const overlayBottomPercent = this.parsePositiveNumber(body.overlay_bottom_percent, 25);
    const durationSeconds = this.parseStrictPositiveNumber(body.duration_seconds, "duration_seconds debe ser mayor a 0 en playlist.");

    if (!["bottom", "top", "left", "right", "L"].includes(position)) {
      throw this.badRequest("position invalido en playlist.");
    }

    if (position === "L" && (overlayLeftPercent > 50 || overlayBottomPercent > 50)) {
      throw this.badRequest("left_percent y bottom_percent deben estar entre 1 y 50 para items Forma L.");
    }

    if (contentType !== "image" && contentType !== "video") {
      throw this.badRequest("content_type debe ser image o video en playlist.");
    }

    if (typeof contentUrl !== "string" || !contentUrl.trim()) {
      throw this.badRequest("content_url debe ser string no vacio en playlist.");
    }

    return {
      id: typeof body.id === "string" && body.id.trim() ? body.id.trim() : `item-${index + 1}`,
      position: position as TvOverlayPosition,
      overlay_size_percent: overlaySizePercent,
      overlay_left_percent: overlayLeftPercent,
      overlay_bottom_percent: overlayBottomPercent,
      content_type: contentType,
      content_url: contentUrl.trim(),
      content_name: typeof body.content_name === "string" ? body.content_name.trim() : "",
      fit_mode: this.parseContentFitMode(body.fit_mode, contentType),
      duration_seconds: durationSeconds,
    };
  }

  private parseTvLiveEventPayload(payload: unknown, existing: DeviceTvLiveEventRecord | undefined, enabled: boolean, requireContent: boolean) {
    const body = payload && typeof payload === "object" && !Array.isArray(payload) ? (payload as TvLiveEventPayload) : {};
    const content = this.parseTvLiveEventContent(body.content, existing);
    const audio = this.parseTvLiveEventAudio(body.audio, existing);

    if (requireContent && (!content.contentType || !content.contentSource)) {
      throw this.badRequest("Selecciona una imagen o video para lanzar el evento.");
    }

    return {
      enabled,
      type: "birthday" as const,
      contentType: content.contentType,
      contentSource: content.contentSource,
      contentFit: content.contentFit,
      audioSource: audio.audioSource,
      captureVolume: audio.captureVolume,
      musicVolume: audio.musicVolume,
      position: "fullscreen" as const,
      loop: true,
    };
  }

  private parseTvLiveEventContent(content: TvLiveEventPayload["content"] | undefined, existing: DeviceTvLiveEventRecord | undefined): {
    contentType: "image" | "video" | null;
    contentSource: string | null;
    contentFit: "contain" | "cover" | "center";
  } {
    if (content === undefined) {
      return {
        contentType: existing?.content_type ?? null,
        contentSource: existing?.content_source ?? null,
        contentFit: existing?.content_fit ?? "contain",
      };
    }

    if (content === null) {
      return {
        contentType: null,
        contentSource: null,
        contentFit: "contain" as const,
      };
    }

    if (!content || typeof content !== "object" || Array.isArray(content)) {
      throw this.badRequest("content debe ser objeto.");
    }

    const contentType = content.type;
    const source = content.source;

    if (contentType !== "image" && contentType !== "video") {
      throw this.badRequest("event.content.type debe ser image o video.");
    }

    if (typeof source !== "string" || !source.trim()) {
      throw this.badRequest("event.content.source debe ser string no vacio.");
    }

    return {
      contentType,
      contentSource: source.trim(),
      contentFit: this.parseContentFitMode(content.fit, contentType),
    };
  }

  private parseTvLiveEventAudio(audio: TvLiveEventPayload["audio"] | undefined, existing: DeviceTvLiveEventRecord | undefined) {
    if (audio === undefined) {
      return {
        audioSource: existing?.audio_source ?? null,
        captureVolume: existing?.capture_volume ?? 20,
        musicVolume: existing?.music_volume ?? 100,
      };
    }

    if (audio === null) {
      return {
        audioSource: null,
        captureVolume: 20,
        musicVolume: 100,
      };
    }

    if (!audio || typeof audio !== "object" || Array.isArray(audio)) {
      throw this.badRequest("audio debe ser objeto.");
    }

    const source = audio.source;

    if (source !== undefined && source !== null && source !== "" && typeof source !== "string") {
      throw this.badRequest("event.audio.source debe ser string.");
    }

    return {
      audioSource: typeof source === "string" && source.trim() ? source.trim() : null,
      captureVolume: this.parseNonNegativeNumber(audio.capture_volume, 20),
      musicVolume: this.parseNonNegativeNumber(audio.music_volume, 100),
    };
  }

  private async assertTvLiveDevice(deviceId: string) {
    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device) {
      throw this.notFound("Device no encontrado.");
    }

    if (device.business_model !== "tv_publicidad" && device.mode !== "tv_live") {
      throw this.badRequest("El device debe ser tv_publicidad para TV Live.");
    }

    return device;
  }

  private async resolveTvLivePublishPayload(deviceId: string, payload: unknown): Promise<TvLivePublishPayload> {
    if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      return this.parseTvLivePublishPayload(payload);
    }

    const draft = await this.deviceRepository.findDeviceTvLiveDraft(deviceId);
    if (draft) {
      return this.snapshotFromDraftRecord(draft);
    }

    return this.getPublishedTvLiveSnapshot(deviceId);
  }

  private async getPublishedTvLiveSnapshot(deviceId: string): Promise<TvLiveEditorSnapshot> {
    const tvConfig = await this.deviceRepository.findDeviceTvConfig(deviceId);
    const assignments = await this.deviceRepository.listDeviceContentAssignments(deviceId);
    const overlayAssignment = assignments.find((assignment) => assignment.target_key === "overlay") ?? null;

    return {
      tv_config: tvConfig ? this.tvConfigPayloadFromRecord(tvConfig) : this.defaultTvConfigPayload(),
      content: overlayAssignment ? this.contentPayloadFromRecord(overlayAssignment) : null,
    };
  }

  private snapshotFromDraftRecord(draft: DeviceTvLiveDraftRecord): TvLiveEditorSnapshot {
    return {
      tv_config: {
        input_source: draft.input_source,
        input_width: draft.input_width,
        input_height: draft.input_height,
        input_framerate: draft.input_framerate,
        overlay_enabled: draft.overlay_enabled,
        overlay_position: draft.overlay_position,
        overlay_size_percent: draft.overlay_size_percent === 20 ? 20 : 25,
        overlay_left_percent: draft.overlay_left_percent,
        overlay_bottom_percent: draft.overlay_bottom_percent,
        visibility_mode: draft.visibility_mode,
        visible_seconds: draft.visible_seconds,
        hidden_seconds: draft.hidden_seconds,
        transition_seconds: draft.transition_seconds,
        overlay_playlist_enabled: draft.overlay_playlist_enabled,
        overlay_playlist_items: this.parsePlaylistItemsFromStorage(draft.overlay_playlist_items),
      },
      content:
        draft.overlay_content_type && draft.overlay_content_url
          ? {
              target_key: "overlay",
              content_type: draft.overlay_content_type,
              content_url: draft.overlay_content_url,
              content_name: draft.overlay_content_name,
              fit_mode: draft.overlay_fit_mode,
            }
          : null,
    };
  }

  private tvConfigPayloadFromRecord(config: DeviceTvConfigRecord): TvConfigPayload {
    return {
      input_source: config.input_source,
      input_width: config.input_width,
      input_height: config.input_height,
      input_framerate: config.input_framerate,
      overlay_enabled: config.overlay_enabled,
      overlay_position: config.overlay_position,
      overlay_size_percent: config.overlay_size_percent === 20 ? 20 : 25,
      overlay_left_percent: config.overlay_left_percent,
      overlay_bottom_percent: config.overlay_bottom_percent,
      visibility_mode: config.visibility_mode,
      visible_seconds: config.visible_seconds,
      hidden_seconds: config.hidden_seconds,
      transition_seconds: config.transition_seconds,
      overlay_playlist_enabled: config.overlay_playlist_enabled,
      overlay_playlist_items: this.parsePlaylistItemsFromStorage(config.overlay_playlist_items),
    };
  }

  private contentPayloadFromRecord(assignment: DeviceContentAssignmentRecord): ContentAssignmentPayload["assignments"][number] {
    return {
      target_key: assignment.target_key,
      content_type: assignment.content_type,
      content_url: assignment.content_url,
      content_name: assignment.content_name,
      fit_mode: assignment.fit_mode,
    };
  }

  private defaultTvConfigPayload(): TvConfigPayload {
    return {
      input_source: "hdmi_capture_1",
      input_width: 1280,
      input_height: 720,
      input_framerate: 30,
      overlay_enabled: false,
      overlay_position: "bottom",
      overlay_size_percent: 25,
      overlay_left_percent: 20,
      overlay_bottom_percent: 25,
      visibility_mode: "permanent",
      visible_seconds: 120,
      hidden_seconds: 30,
      transition_seconds: 1,
      overlay_playlist_enabled: false,
      overlay_playlist_items: [],
    };
  }

  private toDraftInput(parsed: TvLivePublishPayload, userId?: string | null) {
    return {
      inputSource: parsed.tv_config.input_source,
      inputWidth: parsed.tv_config.input_width,
      inputHeight: parsed.tv_config.input_height,
      inputFramerate: parsed.tv_config.input_framerate,
      overlayEnabled: parsed.tv_config.overlay_enabled,
      overlayPosition: parsed.tv_config.overlay_position,
      overlaySizePercent: parsed.tv_config.overlay_size_percent,
      overlayLeftPercent: parsed.tv_config.overlay_left_percent,
      overlayBottomPercent: parsed.tv_config.overlay_bottom_percent,
      visibilityMode: parsed.tv_config.visibility_mode,
      visibleSeconds: parsed.tv_config.visible_seconds,
      hiddenSeconds: parsed.tv_config.hidden_seconds,
      transitionSeconds: parsed.tv_config.transition_seconds,
      overlayPlaylistEnabled: parsed.tv_config.overlay_playlist_enabled,
      overlayPlaylistItems: parsed.tv_config.overlay_playlist_items,
      overlayContentType: parsed.content?.content_type ?? null,
      overlayContentUrl: parsed.content?.content_url ?? null,
      overlayContentName: parsed.content?.content_name ?? "",
      overlayFitMode: parsed.content?.fit_mode ?? this.getDefaultContentFitMode(parsed.content?.content_type ?? "image"),
      updatedBy: userId ?? null,
    };
  }

  private areTvLiveSnapshotsEqual(first: TvLiveEditorSnapshot, second: TvLiveEditorSnapshot) {
    return JSON.stringify(first) === JSON.stringify(second);
  }

  private parsePlaylistItemsFromStorage(value: DeviceTvConfigRecord["overlay_playlist_items"] | DeviceTvLiveDraftRecord["overlay_playlist_items"]) {
    if (!value) return [];

    if (Array.isArray(value)) {
      return value as TvLivePlaylistItemPayload[];
    }

    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? (parsed as TvLivePlaylistItemPayload[]) : [];
      } catch {
        return [];
      }
    }

    return [];
  }

  private parseTvLivePublishPayload(payload: unknown): TvLivePublishPayload {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const body = payload as { tv_config?: unknown; content?: unknown };

    return {
      tv_config: this.parseTvConfigPayload(body.tv_config),
      content: this.parseOptionalContentAssignment(body.content),
    };
  }

  private parseOptionalContentAssignment(content: unknown) {
    if (content === undefined || content === null || content === "") {
      return null;
    }

    return this.parseContentAssignment(content);
  }

  private parseRotationPayload(payload: unknown) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const rotation = (payload as { rotation?: unknown }).rotation;

    if (typeof rotation !== "number" || ![0, 90, 180, 270].includes(rotation)) {
      throw this.badRequest("rotation debe ser 0, 90, 180 o 270.");
    }

    return rotation;
  }

  private parseScreensOrderPayload(payload: unknown) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const order = (payload as { order?: unknown }).order;

    if (!Array.isArray(order) || !order.every((item) => typeof item === "string" && item.trim())) {
      throw this.badRequest("order debe ser array de strings.");
    }

    const normalizedOrder = order.map((item) => item.trim());
    if (new Set(normalizedOrder).size !== normalizedOrder.length) {
      throw this.badRequest("order no debe contener pantallas duplicadas.");
    }

    return normalizedOrder;
  }

  private parseScreensLayoutPayload(payload: unknown) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw this.badRequest("Payload debe ser un objeto JSON.");
    }

    const screens = (payload as { screens?: unknown }).screens;

    if (!Array.isArray(screens)) {
      throw this.badRequest("screens debe ser array.");
    }

    return screens.map((screen) => {
      if (!screen || typeof screen !== "object" || Array.isArray(screen)) {
        throw this.badRequest("Cada screen debe ser objeto.");
      }

      const item = screen as { output_name?: unknown; x?: unknown; y?: unknown };

      if (typeof item.output_name !== "string" || !item.output_name.trim()) {
        throw this.badRequest("screen.output_name debe ser string no vacio.");
      }

      if (typeof item.x !== "number" || typeof item.y !== "number") {
        throw this.badRequest("screen.x y screen.y deben ser numeros.");
      }

      return {
        output_name: item.output_name.trim(),
        x: Math.round(item.x),
        y: Math.round(item.y),
      };
    });
  }

  private parseResolution(resolution: string) {
    const [width, height] = resolution.split("x").map(Number);
    return { width, height };
  }

  private assertUnique(values: string[], message: string) {
    if (new Set(values).size !== values.length) {
      throw this.badRequest(message);
    }
  }

  private orderScreens<T extends { output_name: string; x: number; y: number }>(screens: T[]) {
    return [...screens].sort((first, second) => {
      if (first.y !== second.y) return first.y - second.y;
      if (first.x !== second.x) return first.x - second.x;
      return first.output_name.localeCompare(second.output_name);
    });
  }

  private orderAgentScreens<T extends { output_name: string; x: number; y: number }>(screens: T[]) {
    return [...screens].sort((first, second) => {
      if (first.output_name === "HDMI-1") return -1;
      if (second.output_name === "HDMI-1") return 1;
      if (first.y !== second.y) return first.y - second.y;
      if (first.x !== second.x) return first.x - second.x;
      return first.output_name.localeCompare(second.output_name);
    });
  }

  private buildAgentScreensObject<T extends { output_name: string; x: number; y: number; rotation?: number }>(
    screens: T[],
    getContent: (screen: T) => { type: string; source: string } | null,
  ) {
    return screens.reduce<Record<string, { rotation: number; position: string | null; relative_to: string | null; content: { type: string; source: string } | null }>>(
      (result, screen, index) => {
        const relativeLink = this.getRelativeScreenLink(screens, screen, index);

        result[screen.output_name] = {
          rotation: typeof screen.rotation === "number" ? screen.rotation : 0,
          position: relativeLink.position,
          relative_to: relativeLink.relativeTo,
          content: getContent(screen),
        };

        return result;
      },
      {},
    );
  }

  private getRelativeScreenLink<T extends { output_name: string; x: number; y: number }>(screens: T[], current: T, index: number) {
    if (index === 0) {
      return { position: null, relativeTo: null };
    }

    const left = screens
      .filter((screen) => screen.output_name !== current.output_name && screen.y === current.y && screen.x < current.x)
      .sort((first, second) => second.x - first.x)[0];
    if (left) {
      return { position: "right", relativeTo: left.output_name };
    }

    const above = screens
      .filter((screen) => screen.output_name !== current.output_name && screen.x === current.x && screen.y < current.y)
      .sort((first, second) => second.y - first.y)[0];
    if (above) {
      return { position: "below", relativeTo: above.output_name };
    }

    const right = screens
      .filter((screen) => screen.output_name !== current.output_name && screen.y === current.y && screen.x > current.x)
      .sort((first, second) => first.x - second.x)[0];
    if (right) {
      return { position: "left", relativeTo: right.output_name };
    }

    const below = screens
      .filter((screen) => screen.output_name !== current.output_name && screen.x === current.x && screen.y > current.y)
      .sort((first, second) => first.y - second.y)[0];
    if (below) {
      return { position: "top", relativeTo: below.output_name };
    }

    const previousScreen = screens[index - 1];
    return {
      position: this.getRelativePosition(previousScreen, current),
      relativeTo: previousScreen.output_name,
    };
  }

  private getRelativePosition(previous: { x: number; y: number }, current: { x: number; y: number }) {
    const deltaX = current.x - previous.x;
    const deltaY = current.y - previous.y;

    if (Math.abs(deltaX) >= Math.abs(deltaY)) {
      return deltaX >= 0 ? "right" : "left";
    }

    return deltaY >= 0 ? "below" : "top";
  }

  private buildWallGrid(screens: Array<{ x: number; y: number }>) {
    const uniqueX = new Set(screens.map((screen) => screen.x));
    const uniqueY = new Set(screens.map((screen) => screen.y));

    return {
      cols: Math.max(uniqueX.size, 1),
      rows: Math.max(uniqueY.size, 1),
    };
  }

  private buildTvInput(config?: DeviceTvConfigRecord) {
    return {
      source: config?.input_source || "hdmi_capture_1",
      width: config?.input_width || 1280,
      height: config?.input_height || 720,
      framerate: config?.input_framerate || 30,
    };
  }

  private buildTvOverlay(config: DeviceTvConfigRecord | undefined, content: RuntimeContent | null) {
    if (!config?.overlay_enabled) {
      return {
        enabled: false,
      };
    }

    if (config.overlay_playlist_enabled) {
      const items = this.parsePlaylistItemsFromStorage(config.overlay_playlist_items);

      if (!items.length) {
        return {
          enabled: false,
        };
      }

      return {
        enabled: true,
        playlist_enabled: true,
        visibility: {
          mode: "timed",
          hidden_seconds: config.hidden_seconds,
          transition_seconds: config.transition_seconds,
        },
        items: items.map((item) => ({
          position: item.position,
          size: this.buildTvOverlayItemSize(item),
          content: {
            type: item.content_type,
            source: item.content_name || this.getSourceFromUrl(item.content_url),
            fit: item.fit_mode,
          },
          duration_seconds: item.duration_seconds,
        })),
      };
    }

    if (!content) {
      return {
        enabled: false,
      };
    }

    return {
      enabled: true,
      position: config.overlay_position,
      content,
      size: this.buildTvOverlaySize(config),
      visibility:
        config.visibility_mode === "timed"
          ? {
              mode: "timed",
              visible_seconds: config.visible_seconds,
              hidden_seconds: config.hidden_seconds,
              transition_seconds: config.transition_seconds,
            }
          : {
              mode: "permanent",
            },
    };
  }

  private tvLiveEventResponse(event?: DeviceTvLiveEventRecord) {
    return {
      enabled: Boolean(event?.enabled && event.content_type && event.content_source),
      type: "birthday",
      content:
        event?.content_type && event.content_source
          ? {
              type: event.content_type,
              source: event.content_source,
              fit: event.content_fit || "contain",
            }
          : null,
      audio: event?.audio_source
        ? {
            source: event.audio_source,
            capture_volume: event.capture_volume ?? 20,
            music_volume: event.music_volume ?? 100,
          }
        : null,
      position: "fullscreen",
      loop: true,
      updated_at: event?.updated_at ?? null,
    };
  }

  private buildTvLiveEventRuntime(event?: DeviceTvLiveEventRecord) {
    const response = this.tvLiveEventResponse(event);

    return {
      enabled: response.enabled,
      type: "birthday",
      content: response.content
        ? {
            type: response.content.type,
            source: this.getSourceFromUrl(response.content.source),
            fit: response.content.fit,
          }
        : null,
      audio: response.audio
        ? {
            source: this.getSourceFromUrl(response.audio.source),
            capture_volume: response.audio.capture_volume,
            music_volume: response.audio.music_volume,
          }
        : null,
      position: "fullscreen",
      loop: true,
    };
  }

  private buildTvOverlayItemSize(item: TvLivePlaylistItemPayload | TvLivePlaylistItemRecord) {
    if (item.position === "top" || item.position === "bottom") {
      return {
        height_percent: item.overlay_size_percent,
      };
    }

    if (item.position === "left" || item.position === "right") {
      return {
        width_percent: item.overlay_size_percent,
      };
    }

    return {
      left_percent: item.overlay_left_percent,
      bottom_percent: item.overlay_bottom_percent,
    };
  }

  private buildTvOverlaySize(config: DeviceTvConfigRecord) {
    if (config.overlay_position === "top" || config.overlay_position === "bottom") {
      return {
        height_percent: config.overlay_size_percent,
      };
    }

    if (config.overlay_position === "left" || config.overlay_position === "right") {
      return {
        width_percent: config.overlay_size_percent,
      };
    }

    return {
      left_percent: config.overlay_left_percent,
      bottom_percent: config.overlay_bottom_percent,
    };
  }

  private parsePositiveNumber(value: unknown, fallback: number) {
    const numericValue = typeof value === "number" ? value : Number(value);
    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : fallback;
  }

  private parseStrictPositiveNumber(value: unknown, message: string) {
    const numericValue = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      throw this.badRequest(message);
    }

    return numericValue;
  }

  private parseNonNegativeNumber(value: unknown, fallback: number) {
    const numericValue = typeof value === "number" ? value : Number(value);
    return Number.isFinite(numericValue) && numericValue >= 0 ? numericValue : fallback;
  }

  private parseAllowedPercent(value: unknown, fallback: 20 | 25): 20 | 25 {
    const numericValue = this.parsePositiveNumber(value, fallback);
    return numericValue === 20 || numericValue === 25 ? numericValue : fallback;
  }

  private parseRequiredString(value: unknown, message: string) {
    if (typeof value !== "string" || !value.trim()) {
      throw this.badRequest(message);
    }

    return value.trim();
  }

  private parseOptionalString(value: unknown, message: string) {
    if (value === undefined) {
      return undefined;
    }

    if (typeof value !== "string" || !value.trim()) {
      throw this.badRequest(message);
    }

    return value.trim();
  }

  private async hasValidDevicePlacement(device: Pick<DeviceRecord, "client_id" | "location_id">) {
    try {
      await this.assertValidDevicePlacement(device, "Cliente o sede invalida.");
      return true;
    } catch (error) {
      if (!(error instanceof Error) || (error as Error & { status?: number }).status !== 400) {
        throw error;
      }

      return false;
    }
  }

  private async assertValidDevicePlacement(device: Pick<DeviceRecord, "client_id" | "location_id">, message: string) {
    await this.assertValidClientLocation(device.client_id, device.location_id, message);
  }

  private async assertValidClientLocation(clientId: string | null | undefined, locationId: string | null | undefined, message: string) {
    if (!clientId || !locationId) {
      throw this.badRequest(message);
    }

    const client = await this.deviceRepository.findClientById(clientId);
    const location = await this.deviceRepository.findLocationById(locationId);

    if (!client || !location || location.client_id !== clientId) {
      throw this.badRequest(message);
    }
  }

  private getSourceFromUrl(url: string) {
    const cleanUrl = url.split("?")[0];
    return cleanUrl.split("/").filter(Boolean).pop() || cleanUrl;
  }

  private generateEnrollmentCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const segment = () => Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
    return `${segment()}-${segment()}`;
  }

  private async assertClientOwnsDevice(user: AuthenticatedRequestUser, deviceId: string) {
    if (user.role !== "usuario_cliente" || !user.clientId) {
      throw this.forbidden();
    }

    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);

    if (!device || device.client_id !== user.clientId) {
      throw this.forbidden();
    }
  }

  private async assertClientDeviceAccess(user: AuthenticatedRequestUser, deviceId: string, requireTvLiveEvent: boolean) {
    if (!user.clientId || (user.role !== "usuario_cliente" && user.role !== "operador_eventos")) {
      throw this.forbidden();
    }

    const device = await this.deviceRepository.findDeviceByDeviceId(deviceId);
    if (!device || device.client_id !== user.clientId) {
      throw this.forbidden();
    }

    if (requireTvLiveEvent && (device.business_model !== "tv_publicidad" || device.mode !== "tv_live")) {
      throw this.forbidden();
    }

    if (user.role === "operador_eventos") {
      if (!device.location_id || !(await this.deviceRepository.userHasLocationAccess(user.userId, device.location_id))) {
        throw this.forbidden();
      }
    }

    return device;
  }

  private async assertClientEventMediaAccess(user: AuthenticatedRequestUser, deviceId: string, payload: unknown) {
    if (!user.clientId || !payload || typeof payload !== "object" || Array.isArray(payload)) return;
    const body = payload as { content?: { source?: unknown } | null; audio?: { source?: unknown } | null };
    const sources = [body.content?.source, body.audio?.source].filter((source): source is string => typeof source === "string" && Boolean(source.trim()));
    if (!sources.length) return;

    const existing = await this.deviceRepository.findDeviceTvLiveEvent(deviceId);
    const existingSources = new Set([existing?.content_source, existing?.audio_source].filter(Boolean));

    for (const source of sources) {
      if (existingSources.has(source)) continue;
      const fileName = this.getSourceFromUrl(source);
      const asset = await this.deviceRepository.findMediaAssetByFileName(fileName);
      if (!asset || asset.client_id !== user.clientId) {
        throw this.forbidden();
      }
    }
  }

  private badRequest(message: string) {
    const error = new Error(message) as Error & { status: number };
    error.status = 400;
    return error;
  }

  private notFound(message: string) {
    const error = new Error(message) as Error & { status: number };
    error.status = 404;
    return error;
  }

  private forbidden() {
    const error = new Error("Permisos insuficientes.") as Error & { status: number };
    error.status = 403;
    return error;
  }
}
