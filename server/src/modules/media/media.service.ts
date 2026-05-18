import fs from "node:fs/promises";
import path from "node:path";
import type { MediaItem } from "./media.types";

export class MediaService {
  constructor(private readonly uploadsDir: string) {}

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
}
