export type MediaKind = "image" | "video";

export type MediaItem = {
  url: string;
  name: string;
  type: MediaKind;
  size: number;
};
