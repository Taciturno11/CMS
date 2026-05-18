export type DeviceConfigPayload = {
  device: {
    device_id: string;
    enrollment_code: string;
  };
};

export type DeviceState = "provisioning" | "identify_screens" | "ready";

export type DeviceRecord = {
  id: string;
  device_id: string;
  enrollment_code: string;
  state: DeviceState;
  business_model: string;
  mode: string;
  client_id: string | null;
  location_id: string | null;
  player_id: string | null;
  agent_version: string | null;
  os_info: string | null;
  local_ip: string | null;
  last_seen_at: string | null;
  registered_at: string;
  activated_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DeviceScreenInput = {
  output: string;
  resolution: string;
  x: number;
  y: number;
};

export type DeviceScreenRecord = {
  id: string;
  device_id: string;
  output_name: string;
  resolution: string;
  width: number;
  height: number;
  x: number;
  y: number;
  is_confirmed: boolean;
  created_at: string;
  updated_at: string;
};

export type DeviceConfigRequestRecord = {
  id: string;
  device_id: string;
  enrollment_code: string;
  payload_json: string;
  received_at: string;
};
