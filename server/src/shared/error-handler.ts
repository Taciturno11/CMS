import multer from "multer";
import type { ErrorRequestHandler } from "express";

type HttpError = Error & {
  status?: number;
  code?: string;
  usageCount?: number;
  usages?: Array<{ deviceId: string; screenId: string }>;
};

export const errorHandler: ErrorRequestHandler = (error: HttpError, _req, res, next) => {
  if (!error) {
    next();
    return;
  }

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ error: "El archivo excede el limite de 200 MB." });
      return;
    }

    res.status(400).json({ error: error.message });
    return;
  }

  const payload: Record<string, unknown> = {
    error: error.message ?? "Error inesperado.",
  };

  if (typeof error.usageCount === "number") {
    payload.message = error.message;
    payload.usageCount = error.usageCount;
  }

  if (error.usages) {
    payload.usages = error.usages;
  }

  res.status(error.status ?? 400).json(payload);
};
