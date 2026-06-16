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

export type DeviceCaptureDeviceInput = {
  id: string;
  device?: string;
  name?: string;
};

export type DeviceWithScreenCount = DeviceRecord & { screen_count: number };

export type DeviceScreenRecord = {
  id: string;
  device_id: string;
  output_name: string;
  resolution: string;
  width: number;
  height: number;
  x: number;
  y: number;
  detected_x: number;
  detected_y: number;
  rotation: number;
  is_confirmed: boolean;
  is_detected: boolean;
  last_reported_at: string | null;
  missing_since: string | null;
  created_at: string;
  updated_at: string;
};

export type DeviceCaptureDeviceRecord = {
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

export type DeviceContentAssignmentRecord = {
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

export type TvLivePlaylistItemRecord = {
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

export type DeviceTvConfigRecord = {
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
  overlay_playlist_items: TvLivePlaylistItemRecord[] | string | null;
  created_at: string;
  updated_at: string;
};

export type DeviceTvLiveDraftRecord = {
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
  overlay_content_type: "image" | "video" | null;
  overlay_content_url: string | null;
  overlay_content_name: string;
  overlay_fit_mode: "contain" | "cover" | "center";
  overlay_playlist_enabled: boolean;
  overlay_playlist_items: TvLivePlaylistItemRecord[] | string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type DeviceTvLiveEventRecord = {
  id: string;
  device_id: string;
  enabled: boolean;
  type: "birthday";
  content_type: "image" | "video" | null;
  content_source: string | null;
  content_fit: "contain" | "cover" | "center";
  audio_source: string | null;
  capture_volume: number;
  music_volume: number;
  position: "fullscreen";
  loop: boolean;
  updated_by: string | null;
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
