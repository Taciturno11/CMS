import type { DeviceRepository } from "./device.repository";
import type { DeviceConfigPayload, DeviceScreenInput, DeviceState } from "./device.types";

type CapabilitiesPayload = {
  device_id: string;
  screens: DeviceScreenInput[];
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
  clientId?: string;
  locationId?: string;
  playerId?: string;
  businessModel?: string;
  mode?: string;
  name?: string;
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
      const screens = await this.deviceRepository.listDeviceScreens(device.device_id);

      return {
        state: "ready",
        business_model: device.business_model,
        mode: device.mode,
        config_version: 1,
        layout: {
          screens: screens.map((screen) => ({
            output: screen.output_name,
            resolution: screen.resolution,
            x: screen.x,
            y: screen.y,
            width: screen.width,
            height: screen.height,
          })),
          assets: [],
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

    await this.deviceRepository.createEvent(capabilities.device_id, "device_capabilities", "Pantallas detectadas recibidas.", payload);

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
      },
    };
  }

  async activateDevice(payload: unknown) {
    const activation = this.parseActivatePayload(payload);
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

    const body = payload as { device_id?: unknown; screens?: unknown };

    if (typeof body.device_id !== "string" || !body.device_id.trim()) {
      throw this.badRequest("device_id debe ser string no vacio.");
    }

    if (!Array.isArray(body.screens)) {
      throw this.badRequest("screens debe ser array.");
    }

    return {
      device_id: body.device_id.trim(),
      screens: body.screens.map((screen) => this.parseScreenInput(screen)),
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

    return {
      enrollmentCode: body.enrollment_code.trim(),
      clientId: typeof body.client_id === "string" ? body.client_id : undefined,
      locationId: typeof body.location_id === "string" ? body.location_id : undefined,
      playerId: typeof body.player_id === "string" ? body.player_id : undefined,
      businessModel: typeof body.business_model === "string" ? body.business_model : undefined,
      mode: typeof body.mode === "string" ? body.mode : undefined,
      name: typeof body.name === "string" ? body.name : undefined,
    };
  }

  private parseResolution(resolution: string) {
    const [width, height] = resolution.split("x").map(Number);
    return { width, height };
  }

  private generateEnrollmentCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const segment = () =>
      Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
    return `${segment()}-${segment()}`;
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
}
