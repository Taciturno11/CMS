import type { MediaItem } from "./types";
import { buildAuthHeaders } from "../../lib/authSessionStorage";

export async function listMedia() {
  const response = await fetch("/api/media", { cache: "no-store" });
  if (!response.ok) return [];
  return response.json() as Promise<MediaItem[]>;
}

export async function uploadMedia(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/media/upload", {
    method: "POST",
    headers: buildAuthHeaders(),
    body: formData,
  });

  if (!response.ok) return null;
  return response.json() as Promise<MediaItem>;
}

export async function deleteMedia(filename: string) {
  const response = await fetch(`/api/media/${encodeURIComponent(filename)}`, {
    method: "DELETE",
    headers: buildAuthHeaders(),
  });

  return response.ok;
}
