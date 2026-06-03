import type { MediaItem } from "./types";
import { buildAuthHeaders } from "../../lib/authSessionStorage";

export async function listMedia() {
  const response = await fetch("/api/media", {
    cache: "no-store",
    headers: buildAuthHeaders(),
  });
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

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    return {
      ok: false as const,
      status: response.status,
      message:
        payload && typeof payload.message === "string"
          ? payload.message
          : payload && typeof payload.error === "string"
            ? payload.error
            : "No se pudo eliminar el archivo.",
      usageCount: payload && typeof payload.usageCount === "number" ? payload.usageCount : 0,
    };
  }

  return {
    ok: true as const,
    status: response.status,
    message: "Archivo eliminado.",
    usageCount: 0,
  };
}
