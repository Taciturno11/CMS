import fs from "node:fs/promises";
import path from "node:path";
import type { DatabaseConnection } from "../../database/database.types";
import type { MediaItem } from "./media.types";

export class MediaService {
  constructor(
    private readonly uploadsDir: string,
    private readonly db: DatabaseConnection,
  ) {}

  async listMedia(): Promise<MediaItem[]> {
    const files = await fs.readdir(this.uploadsDir);
    const items: MediaItem[] = [];

    for (const filename of files) {
      const filePath = path.join(this.uploadsDir, filename);
      const stat = await fs.stat(filePath);

      if (!stat.isFile()) continue;

      const ext = path.extname(filename).toLowerCase();
      const isVideo = [".mp4", ".webm"].includes(ext);

      items.push({
        url: `/uploads/${filename}`,
        name: filename,
        type: isVideo ? "video" : "image",
        size: stat.size,
      });
    }

    return items;
  }

  async deleteMedia(filename: string) {
    const safePath = path.resolve(this.uploadsDir, filename);
    const relativePath = path.relative(this.uploadsDir, safePath);

    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
      const error = new Error("Ruta no permitida.") as Error & { status: number };
      error.status = 403;
      throw error;
    }

    const usage = await this.findMediaUsage(filename);

    if (usage.usageCount > 0) {
      const conflict = new Error("No se puede eliminar este archivo porque esta asignado a uno o mas dispositivos.") as Error & {
        status: number;
        usageCount: number;
        usages: Array<{ deviceId: string; screenId: string }>;
      };
      conflict.status = 409;
      conflict.usageCount = usage.usageCount;
      conflict.usages = usage.usages;
      throw conflict;
    }

    try {
      await fs.unlink(safePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        const notFound = new Error("Archivo no encontrado.") as Error & { status: number };
        notFound.status = 404;
        throw notFound;
      }

      throw error;
    }
  }

  private async findMediaUsage(filename: string) {
    const decodedFilename = decodeURIComponent(filename);
    const uploadUrl = `/uploads/${decodedFilename}`;
    const encodedUploadUrl = `/uploads/${encodeURIComponent(decodedFilename)}`;

    const rows = await this.db<{ device_id: string; target_key: string }>("device_content_assignments")
      .select("device_id", "target_key")
      .whereIn("content_url", [uploadUrl, encodedUploadUrl])
      .orWhere("content_name", decodedFilename);

    return {
      usageCount: rows.length,
      usages: rows.map((row) => ({
        deviceId: row.device_id,
        screenId: row.target_key,
      })),
    };
  }
}
