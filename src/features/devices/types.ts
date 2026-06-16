export type DeviceState = "provisioning" | "identify_screens" | "ready";

export type DeviceScreen = {
  id: string;
  device_id: string;
  output_name: string;
  resolution: string;
  width: number;
  height: number;
  x: number;
  y: number;
  detected_x?: number;
  detected_y?: number;
  rotation: number;
  is_confirmed: boolean;
  is_detected: boolean;
  last_reported_at: string | null;
  missing_since: string | null;
  created_at: string;
  updated_at: string;
};

export type DeviceCaptureDevice = {
  id: string;
  device_id: string;
  capture_id: string;
  device_path: string | null;
  name: string | null;
  is_detected: boolean;
  last_reported_at: string | null;
  missing_since: string | null;
  created_at: string;
  updated_at: string;
};

export type DeviceContentAssignment = {
  id: string;
  device_id: string;
  target_key: string;
  content_type: "image" | "video";
  content_url: string;
  content_name: string;
  fit_mode: "contain" | "cover" | "center";
  created_at: string;
  updated_at: string;
};

export type TvOverlayPosition = "bottom" | "top" | "left" | "right" | "L";
export type TvOverlayVisibilityMode = "permanent" | "timed";

export type TvLivePlaylistItem = {
  id: string;
  position: TvOverlayPosition;
  overlay_size_percent: number;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  content_type: "image" | "video";
  content_url: string;
  content_name: string;
  fit_mode: "contain" | "cover" | "center";
  duration_seconds: number;
};

export type DeviceTvConfig = {
  id: string;
  device_id: string;
  input_source: string;
  input_width: number;
  input_height: number;
  input_framerate: number;
  overlay_enabled: boolean;
  overlay_position: TvOverlayPosition;
  overlay_size_percent: number;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  visibility_mode: TvOverlayVisibilityMode;
  visible_seconds: number;
  hidden_seconds: number;
  transition_seconds: number;
  overlay_playlist_enabled: boolean;
  overlay_playlist_items: TvLivePlaylistItem[];
  created_at: string;
  updated_at: string;
};

export type TvLiveEventContent = {
  type: "image" | "video";
  source: string;
  fit: "contain" | "cover" | "center";
};

export type TvLiveEventAudio = {
  source: string;
  capture_volume: number;
  music_volume: number;
};

export type TvLiveEvent = {
  enabled: boolean;
  type: "birthday";
  content: TvLiveEventContent | null;
  audio: TvLiveEventAudio | null;
  position: "fullscreen";
  loop: boolean;
  updated_at?: string | null;
};

export type Device = {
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

export type DeviceDetail = Device & {
  screens: DeviceScreen[];
  capture_devices: DeviceCaptureDevice[];
  content_assignments: DeviceContentAssignment[];
  tv_config?: DeviceTvConfig | null;
};
