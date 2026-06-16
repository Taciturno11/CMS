import path from "node:path";
import dotenv from "dotenv";

const prodRoot = process.env.ROOT_DIR;
const rootDir = prodRoot
  ? path.resolve(prodRoot)
  : path.resolve(__dirname, "../../..");
const serverDir = prodRoot
  ? path.join(rootDir, "server")
  : path.resolve(__dirname, "../..");
dotenv.config({ path: path.join(serverDir, ".env") });

export type DatabaseClient = "sqlite" | "postgres" | "mysql";

export const serverEnv = {
  rootDir,
  serverDir,
  nodeEnv: process.env.NODE_ENV ?? "development",
  host: process.env.HOST ?? "0.0.0.0",
  port: Number(process.env.PORT ?? 8080),
  bodyLimit: process.env.BODY_LIMIT ?? "10mb",
  distDir: path.join(rootDir, "dist"),
  configDir: path.join(rootDir, "runtime_data"),
  configFile: path.join(rootDir, "runtime_data", "signage-config.json"),
  uploadsDir: path.join(rootDir, "uploads"),
  maxFileSize: Number(process.env.MAX_FILE_SIZE ?? 200 * 1024 * 1024),
  database: {
    client: (process.env.DATABASE_CLIENT ?? "sqlite") as DatabaseClient,
    url: process.env.DATABASE_URL ?? path.join(rootDir, "runtime_data", "cms.sqlite"),
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? "",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "8h",
    otpTtlMinutes: Number(process.env.AUTH_OTP_TTL_MINUTES ?? 10),
    otpLength: Number(process.env.AUTH_OTP_LENGTH ?? 6),
    otpMaxAttempts: Number(process.env.AUTH_OTP_MAX_ATTEMPTS ?? 5),
    otpResendCooldownSeconds: Number(process.env.AUTH_OTP_RESEND_COOLDOWN_SECONDS ?? 60),
    otpPepper: process.env.AUTH_OTP_PEPPER ?? "",
  },
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 465),
    secure: process.env.SMTP_SECURE === "false" ? false : true,
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    fromEmail: process.env.SMTP_FROM_EMAIL ?? "",
    fromName: process.env.SMTP_FROM_NAME ?? "Unitek Signage",
  },
};

export const mediaMimeTypes = {
  images: ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "image/gif"],
  videos: ["video/mp4", "video/webm"],
  audios: ["audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg", "audio/webm", "audio/aac", "audio/mp4", "audio/x-m4a"],
};

export const allowedMediaTypes = [...mediaMimeTypes.images, ...mediaMimeTypes.videos, ...mediaMimeTypes.audios];
