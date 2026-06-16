import type {
  PublishDeviceTvLivePayload,
  TvLivePlaylistItemPayload,
} from "./deviceApi";
import { getDefaultFitModeForMedia } from "./deviceContentLayout";
import type { TvOverlayPosition, TvOverlayVisibilityMode } from "./types";
import type { MediaItem } from "../media/types";

export type TvFormState = {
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

export const defaultTvForm: TvFormState = {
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

export function normalizeTvForm(input: Record<string, unknown> | null | undefined, captureSource?: string): TvFormState {
  const playlistItems = Array.isArray(input?.overlay_playlist_items)
    ? input.overlay_playlist_items.map((item, index) => {
        const value = item as Partial<TvLivePlaylistItemPayload> & { overlay_size_percent?: number };
        return {
          id: value.id || `playlist-${index + 1}`,
          position: value.position || "bottom",
          overlay_size_percent: value.overlay_size_percent === 20 ? 20 : 25,
          overlay_left_percent: Number(value.overlay_left_percent || 20),
          overlay_bottom_percent: Number(value.overlay_bottom_percent || 25),
          content_type: value.content_type || "image",
          content_url: value.content_url || "",
          content_name: value.content_name || "",
          fit_mode: value.fit_mode || "contain",
          duration_seconds: Number(value.duration_seconds || 15),
        } satisfies TvLivePlaylistItemPayload;
      })
    : [];

  return {
    ...defaultTvForm,
    ...input,
    input_source: typeof input?.input_source === "string" && input.input_source ? input.input_source : captureSource || defaultTvForm.input_source,
    overlay_size_percent: input?.overlay_size_percent === 20 ? 20 : 25,
    overlay_playlist_enabled: Boolean(input?.overlay_playlist_enabled),
    overlay_playlist_items: playlistItems,
  };
}

export function normalizeTvLivePayloadForCompare(payload: PublishDeviceTvLivePayload): PublishDeviceTvLivePayload {
  const tvConfig = normalizeTvForm(payload.tv_config as unknown as Record<string, unknown>);
  const content = tvConfig.overlay_enabled && !tvConfig.overlay_playlist_enabled && payload.content
    ? {
        target_key: "overlay",
        content_type: payload.content.content_type,
        content_url: payload.content.content_url,
        content_name: payload.content.content_name || "",
        fit_mode: payload.content.fit_mode || (payload.content.content_type === "image" ? "contain" : "cover"),
      }
    : null;

  return {
    tv_config: tvConfig,
    content,
  };
}

export function getTvLivePlaylistValidationMessage(items: TvLivePlaylistItemPayload[]) {
  if (!items.length) {
    return "Agrega al menos un item a la playlist antes de transmitir.";
  }

  const hasInvalidContent = items.some(
    (item) => (item.content_type !== "image" && item.content_type !== "video") || !item.content_url.trim(),
  );

  if (hasInvalidContent) {
    return "Cada item de la playlist debe tener una imagen o video valido.";
  }

  const hasInvalidDuration = items.some((item) => !Number.isFinite(Number(item.duration_seconds)) || Number(item.duration_seconds) <= 0);

  if (hasInvalidDuration) {
    return "Cada item de la playlist debe tener una duracion mayor a 0.";
  }

  return "";
}

export function createTvLivePlaylistItem(media: MediaItem): TvLivePlaylistItemPayload {
  if (media.type === "audio") {
    throw new Error("La playlist TV Live solo acepta imagenes o videos.");
  }

  return {
    id: `playlist-${Date.now()}`,
    position: "bottom",
    overlay_size_percent: 20,
    overlay_left_percent: 20,
    overlay_bottom_percent: 25,
    content_type: media.type,
    content_url: media.url,
    content_name: media.name,
    fit_mode: getDefaultFitModeForMedia(media),
    duration_seconds: 15,
  };
}

export function updateTvLivePlaylistItem(
  items: TvLivePlaylistItemPayload[],
  itemId: string,
  patch: Partial<TvLivePlaylistItemPayload>,
) {
  return items.map((item) => (item.id === itemId ? { ...item, ...patch } : item));
}

export function replaceTvLivePlaylistItemContent(items: TvLivePlaylistItemPayload[], itemId: string, media: MediaItem) {
  if (media.type === "audio") {
    return items;
  }

  return updateTvLivePlaylistItem(items, itemId, {
    content_type: media.type,
    content_url: media.url,
    content_name: media.name,
    fit_mode: getDefaultFitModeForMedia(media),
  });
}

export function removeTvLivePlaylistItem(items: TvLivePlaylistItemPayload[], itemId: string) {
  return items.filter((item) => item.id !== itemId);
}
