import type { DeviceState } from "../devices/device.types";

export type ScreenListFilters = {
  clientId?: string;
  locationId?: string;
  state?: DeviceState;
};

export type ScreenProjectionRow = {
  device_id: string;
  enrollment_code: string;
  device_state: DeviceState;
  business_model: string;
  mode: string;
  client_id: string | null;
  client_name: string | null;
  location_id: string | null;
  location_name: string | null;
  last_seen_at: string | null;
  device_updated_at: string;
  screen_id: string | null;
  output_name: string | null;
  resolution: string | null;
  width: number | null;
  height: number | null;
  x: number | null;
  y: number | null;
  rotation: number | null;
  is_confirmed: boolean | null;
  is_detected: boolean | null;
  last_reported_at: string | null;
  missing_since: string | null;
};

export type PublicDetectedScreen = {
  id: string;
  output: string;
  resolution: string;
  width: number;
  height: number;
  x: number;
  y: number;
  rotation: number;
  position: string | null;
  relativeTo: string | null;
  isConfirmed: boolean;
  isDetected: boolean;
  lastReportedAt: string | null;
  missingSince: string | null;
};

export type PublicDeviceScreensGroup = {
  deviceId: string;
  deviceName: string;
  deviceState: DeviceState;
  businessModel: string;
  mode: string;
  clientId: string | null;
  clientName: string | null;
  locationId: string | null;
  locationName: string | null;
  lastSeenAt: string | null;
  screenCount: number;
  detectedScreenCount: number;
  screens: PublicDetectedScreen[];
};
