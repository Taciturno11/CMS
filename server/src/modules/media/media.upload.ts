import path from "node:path";
import multer from "multer";
import { allowedMediaTypes, serverEnv } from "../../config/env";

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, serverEnv.uploadsDir),
  filename: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const prefix = file.mimetype.startsWith("video/") ? "vid" : file.mimetype.startsWith("audio/") ? "aud" : "img";
    callback(null, `${prefix}-${Date.now()}${ext}`);
  },
});

export const uploadMedia = multer({
  storage,
  limits: { fileSize: serverEnv.maxFileSize },
  fileFilter: (_req, file, callback) => {
    if (allowedMediaTypes.includes(file.mimetype)) {
      callback(null, true);
      return;
    }

    callback(new Error(`Tipo de archivo no permitido: ${file.mimetype}`));
  },
});
