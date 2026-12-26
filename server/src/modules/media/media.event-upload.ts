import path from "node:path";
import multer from "multer";
import { serverEnv } from "../../config/env";

const eventMimeTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, serverEnv.uploadsDir),
  filename: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const prefix = file.mimetype.startsWith("audio/") ? "event-aud" : file.mimetype.startsWith("video/") ? "event-vid" : "event-img";
    callback(null, `${prefix}-${Date.now()}${ext}`);
  },
});

export const uploadEventMedia = multer({
  storage,
  limits: { fileSize: serverEnv.maxFileSize, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (eventMimeTypes.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(new Error(`Tipo de archivo no permitido para evento: ${file.mimetype}`));
  },
});
