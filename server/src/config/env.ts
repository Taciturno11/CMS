import path from "node:path";
import dotenv from "dotenv";

const rootDir = path.resolve(__dirname, "../../..");
const serverDir = path.resolve(__dirname, "../..");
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
    initialAdminEmail: process.env.INITIAL_ADMIN_EMAIL ?? "",
    initialAdminPassword: process.env.INITIAL_ADMIN_PASSWORD ?? "",
    initialAdminName: process.env.INITIAL_ADMIN_NAME ?? "Administrador Unitek",
    developmentClientName: process.env.DEV_CLIENT_NAME ?? "",
    developmentClientTaxId: process.env.DEV_CLIENT_TAX_ID ?? "",
    developmentClientUserEmail: process.env.DEV_CLIENT_USER_EMAIL ?? "",
    developmentClientUserPassword: process.env.DEV_CLIENT_USER_PASSWORD ?? "",
    developmentClientUserName: process.env.DEV_CLIENT_USER_NAME ?? "Usuario Cliente",
  },
};

export const mediaMimeTypes = {
  images: ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "image/gif"],
  videos: ["video/mp4", "video/webm"],
};

export const allowedMediaTypes = [...mediaMimeTypes.images, ...mediaMimeTypes.videos];
