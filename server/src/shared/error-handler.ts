import multer from "multer";
import type { ErrorRequestHandler } from "express";

type HttpError = Error & {
  status?: number;
  code?: string;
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

  res.status(error.status ?? 400).json({ error: error.message ?? "Error inesperado." });
};
