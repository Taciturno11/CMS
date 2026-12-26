import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { AuthenticatedRequestUser } from "../auth/auth.types";
import type { DatabaseConnection } from "../../database/database.types";
import type { MediaItem } from "./media.types";

type MediaAssetRecord = {
  id: string;
  file_name: string;
  original_name: string;
  mime_type: string;
  type: "image" | "video" | "audio";
  size: number;
  uploaded_by_user_id: string | null;
  client_id: string | null;
  created_at: string;
  updated_at: string;
};

export class MediaService {
  constructor(
    private readonly uploadsDir: string,
    private readonly db: DatabaseConnection,
  ) {}

  async listMedia(user: AuthenticatedRequestUser): Promise<MediaItem[]> {
    if (user.role !== "admin_unitek") {
      if (!user.clientId) return [];
      return this.listClientMedia(user.clientId);
    }

    const files = await fs.readdir(this.uploadsDir);
    const items: MediaItem[] = [];

    for (const filename of files) {
      const filePath = path.join(this.uploadsDir, filename);
      const stat = await fs.stat(filePath);

      if (!stat.isFile()) continue;

      const ext = path.extname(filename).toLowerCase();
      const isVideo = [".mp4", ".webm"].includes(ext);
      const isAudio = [".mp3", ".wav", ".ogg", ".m4a", ".aac"].includes(ext);

      items.push({
        url: `/uploads/${filename}`,
        name: filename,
        type: isAudio ? "audio" : isVideo ? "video" : "image",
        size: stat.size,
      });
    }

    return items;
  }

  async registerUploadedMedia(file: Express.Multer.File, user: AuthenticatedRequestUser): Promise<MediaItem> {
    if (user.role !== "admin_unitek" && !user.clientId) {
      const error = new Error("Usuario cliente sin cliente asociado.") as Error & { status: number };
      error.status = 403;
      throw error;
    }

    const item = this.toMediaItem(file.filename, file.size, file.mimetype);
    const now = new Date().toISOString();

    await this.db<MediaAssetRecord>("media_assets")
      .insert({
        id: randomUUID(),
        file_name: file.filename,
        original_name: file.originalname,
        mime_type: file.mimetype,
        type: item.type,
        size: file.size,
        uploaded_by_user_id: user.userId,
        client_id: user.role === "admin_unitek" ? null : user.clientId,
        created_at: now,
        updated_at: now,
      })
      .onConflict("file_name")
      .merge({
        original_name: file.originalname,
        mime_type: file.mimetype,
        type: item.type,
        size: file.size,
        uploaded_by_user_id: user.userId,
        client_id: user.role === "admin_unitek" ? null : user.clientId,
        updated_at: now,
      });

    return item;
  }

  async registerEventMedia(file: Express.Multer.File, user: AuthenticatedRequestUser, deviceId: string) {
    if (!user.clientId || (user.role !== "usuario_cliente" && user.role !== "operador_eventos")) {
      throw this.forbidden();
    }

    const device = await this.db<{ client_id: string | null; location_id: string | null; business_model: string; mode: string }>("devices")
      .select("client_id", "location_id", "business_model", "mode")
      .where({ device_id: deviceId })
      .first();

    if (!device || device.client_id !== user.clientId || device.business_model !== "tv_publicidad" || device.mode !== "tv_live") {
      throw this.forbidden();
    }

    if (user.role === "operador_eventos") {
      if (!device.location_id) throw this.forbidden();
      const access = await this.db("user_locations").where({ user_id: user.userId, location_id: device.location_id }).first();
      if (!access) throw this.forbidden();
    }

    return this.registerUploadedMedia(file, user);
  }

  async deleteMedia(filename: string, user: AuthenticatedRequestUser) {
    const safePath = path.resolve(this.uploadsDir, filename);
    const relativePath = path.relative(this.uploadsDir, safePath);

    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
      const error = new Error("Ruta no permitida.") as Error & { status: number };
      error.status = 403;
      throw error;
    }

    await this.assertCanAccessMedia(filename, user);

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
      await this.db("media_assets").where({ file_name: decodeURIComponent(filename) }).del();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        const notFound = new Error("Archivo no encontrado.") as Error & { status: number };
        notFound.status = 404;
        throw notFound;
      }

      throw error;
    }
  }

  private async listClientMedia(clientId: string): Promise<MediaItem[]> {
    const rows = await this.db<MediaAssetRecord>("media_assets")
      .where({ client_id: clientId })
      .orderBy("created_at", "desc");
    const items: MediaItem[] = [];

    for (const row of rows) {
      const filePath = path.join(this.uploadsDir, row.file_name);
      try {
        const stat = await fs.stat(filePath);
        if (!stat.isFile()) continue;
        items.push(this.toMediaItem(row.file_name, stat.size || row.size, row.mime_type));
      } catch {
        // Ignore DB metadata for files that no longer exist on disk.
      }
    }

    return items;
  }

  private async assertCanAccessMedia(filename: string, user: AuthenticatedRequestUser) {
    if (user.role === "admin_unitek") return;

    const decodedFilename = decodeURIComponent(filename);
    const asset = await this.db<MediaAssetRecord>("media_assets").where({ file_name: decodedFilename }).first();

    if (!asset || !user.clientId || asset.client_id !== user.clientId) {
      const error = new Error("Archivo no encontrado.") as Error & { status: number };
      error.status = 404;
      throw error;
    }
  }

  private forbidden() {
    const error = new Error("Permisos insuficientes.") as Error & { status: number };
    error.status = 403;
    return error;
  }

  private toMediaItem(filename: string, size: number, mimeType?: string): MediaItem {
    const ext = path.extname(filename).toLowerCase();
    const isVideo = mimeType?.startsWith("video/") || [".mp4", ".webm"].includes(ext);
    const isAudio = mimeType?.startsWith("audio/") || [".mp3", ".wav", ".ogg", ".m4a", ".aac"].includes(ext);

    return {
      url: `/uploads/${filename}`,
      name: filename,
      type: isAudio ? "audio" : isVideo ? "video" : "image",
      size,
    };
  }

  private async findMediaUsage(filename: string) {
    const decodedFilename = decodeURIComponent(filename);
    const uploadUrl = `/uploads/${decodedFilename}`;
    const encodedUploadUrl = `/uploads/${encodeURIComponent(decodedFilename)}`;

    const rows = await this.db<{ device_id: string; target_key: string }>("device_content_assignments")
      .select("device_id", "target_key")
      .whereIn("content_url", [uploadUrl, encodedUploadUrl])
      .orWhere("content_name", decodedFilename);

    const playlistRows = await this.db<{ device_id: string }>("device_tv_configs")
      .select("device_id")
      .whereRaw("overlay_playlist_items::text LIKE ?", [`%${decodedFilename}%`]);

    const draftPlaylistRows = await this.db<{ device_id: string }>("device_tv_live_drafts")
      .select("device_id")
      .whereRaw("overlay_playlist_items::text LIKE ?", [`%${decodedFilename}%`]);

    const eventRows = await this.db<{ device_id: string }>("device_tv_live_events")
      .select("device_id")
      .where((builder) => {
        builder
          .whereIn("content_source", [uploadUrl, encodedUploadUrl, decodedFilename])
          .orWhereIn("audio_source", [uploadUrl, encodedUploadUrl, decodedFilename]);
      });

    const playlistUsages = [...playlistRows, ...draftPlaylistRows].map((row) => ({
      device_id: row.device_id,
      target_key: "overlay_playlist",
    }));

    const eventUsages = eventRows.map((row) => ({
      device_id: row.device_id,
      target_key: "tv_live_event",
    }));

    return {
      usageCount: rows.length + playlistUsages.length + eventUsages.length,
      usages: [...rows, ...playlistUsages, ...eventUsages].map((row) => ({
        deviceId: row.device_id,
        screenId: row.target_key,
      })),
    };
  }
}
