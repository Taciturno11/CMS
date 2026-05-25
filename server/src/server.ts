import fs from "node:fs/promises";
import fsSync from "node:fs";
import { serverEnv } from "./config/env";
import { createApp } from "./app";
import { DatabaseService } from "./database/database.service";
import { warmupSmtpTransporter } from "./modules/auth/auth.mailer";
import { ensureJsonFile } from "./shared/files";
import { getLocalIPs } from "./shared/network";

async function ensureRuntimeDirectories() {
  await fs.mkdir(serverEnv.configDir, { recursive: true });
  await fs.mkdir(serverEnv.uploadsDir, { recursive: true });
  await ensureJsonFile(serverEnv.configFile);
}

export async function startServer() {
  await ensureRuntimeDirectories();

  const databaseService = new DatabaseService();
  await databaseService.connect();

  const { app, configService } = createApp(databaseService);
  await configService.load();

  void warmupSmtpTransporter().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.warn(`SMTP warmup no completado: ${message}`);
  });

  app.listen(serverEnv.port, serverEnv.host, () => {
    console.log("");
    console.log("Panel y player signage disponibles.");
    console.log(`Escuchando en: http://${serverEnv.host}:${serverEnv.port}`);

    if (fsSync.existsSync(serverEnv.distDir)) {
      console.log(`Sirviendo build desde: ${serverEnv.distDir}`);
    } else {
      console.log("AVISO: No existe el build dist. Ejecuta `npm run build` primero.");
      console.log("En desarrollo, usa Vite con proxy a este server.");
    }

    console.log("");
    console.log("Prueba en tu PC con una de estas URLs:");
    getLocalIPs().forEach((ip) => {
      console.log(`  - Panel:  http://${ip}:${serverEnv.port}/`);
      console.log(`  - Player: http://${ip}:${serverEnv.port}/player`);
    });
    console.log("");
    console.log("Configuracion compartida en runtime_data/signage-config.json");
    console.log("Archivos de media en uploads/");
    console.log(`Base de datos: ${serverEnv.database.client}`);
    console.log("Presiona Ctrl+C para detener el servidor.");
    console.log("");
  });
}
