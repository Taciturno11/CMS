export type MediaKind = "image" | "video" | "audio";

export type MediaItem = {
  url: string;
  name: string;
  type: MediaKind;
  size: number;
};
