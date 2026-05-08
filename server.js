const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs/promises");
const fsSync = require("fs");
const os = require("os");

// ── Paths ──────────────────────────────────────────────────────────────────────
const ROOT_DIR = __dirname;
const DIST_DIR = path.join(ROOT_DIR, "dist");
const CONFIG_DIR = path.join(ROOT_DIR, "runtime_data");
const CONFIG_FILE = path.join(CONFIG_DIR, "signage-config.json");
const UPLOADS_DIR = path.join(ROOT_DIR, "uploads");

// ── Server config ──────────────────────────────────────────────────────────────
const HOST = "0.0.0.0";
const PORT = 8080;
const BODY_LIMIT = "10mb";
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "image/gif"];
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm"];
const ALLOWED_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES];
const MAX_FILE_SIZE = 200 * 1024 * 1024; // 200 MB

// ── In-memory config cache ─────────────────────────────────────────────────────
let configCache = {};
let miniObsFrame = null;
let miniObsBroadcaster = null;
const miniObsViewers = new Map();

// ── SSE clients ────────────────────────────────────────────────────────────────
const sseClients = new Set();

// ── Multer storage ─────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const prefix = file.mimetype.startsWith("video/") ? "vid" : "img";
    cb(null, `${prefix}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Tipo de archivo no permitido: ${file.mimetype}`));
    }
  },
});

// ── Helpers ────────────────────────────────────────────────────────────────────
async function ensureDirectories() {
  await fs.mkdir(CONFIG_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  try {
    await fs.access(CONFIG_FILE);
  } catch {
    await fs.writeFile(CONFIG_FILE, "{}", "utf8");
  }
}

async function loadConfig() {
  try {
    const raw = await fs.readFile(CONFIG_FILE, "utf8");
    configCache = raw ? JSON.parse(raw) : {};
  } catch {
    configCache = {};
  }
}

async function saveConfig(payload) {
  configCache = payload;
  await fs.writeFile(CONFIG_FILE, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

function broadcastSSE(payload) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  sseClients.forEach((res) => {
    res.write(data);
  });
}

function writeMiniObsSignal(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function getLocalIPs() {
  const ips = new Set(["127.0.0.1"]);
  const interfaces = os.networkInterfaces();
  Object.values(interfaces).forEach((entries) => {
    (entries || []).forEach((entry) => {
      if (entry.family === "IPv4" && !entry.internal) {
        ips.add(entry.address);
      }
    });
  });
  return Array.from(ips).sort();
}

// ── Express app ────────────────────────────────────────────────────────────────
const app = express();

app.use(cors());
app.use(express.json({ limit: BODY_LIMIT }));

// Serve uploaded media files
app.use("/uploads", express.static(UPLOADS_DIR));

// ── API: Config ────────────────────────────────────────────────────────────────
app.get("/api/config", (_req, res) => {
  res.json(configCache);
});

app.post("/api/config", async (req, res) => {
  try {
    const payload = req.body;

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return res.status(400).json({ error: "La configuracion debe ser un objeto JSON." });
    }

    await saveConfig(payload);
    broadcastSSE(payload);
    res.json({ status: "ok" });
  } catch (error) {
    res.status(500).json({ error: `No se pudo guardar: ${error.message}` });
  }
});

// ── API: SSE Stream ────────────────────────────────────────────────────────────
app.get("/api/config/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  // Send current state immediately
  res.write(`data: ${JSON.stringify(configCache)}\n\n`);
  sseClients.add(res);

  req.on("close", () => {
    sseClients.delete(res);
  });
});

// ── API: Media Upload ──────────────────────────────────────────────────────────
app.post("/api/media/upload", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No se recibio ningun archivo." });
  }

  const isVideo = req.file.mimetype.startsWith("video/");
  res.json({
    url: `/uploads/${req.file.filename}`,
    name: req.file.originalname,
    type: isVideo ? "video" : "image",
    size: req.file.size,
  });
});

// ── API: List Media ────────────────────────────────────────────────────────────
app.get("/api/media", async (_req, res) => {
  try {
    const files = await fs.readdir(UPLOADS_DIR);
    const items = [];

    for (const filename of files) {
      const filePath = path.join(UPLOADS_DIR, filename);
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

    res.json(items);
  } catch (error) {
    res.status(500).json({ error: `No se pudo listar media: ${error.message}` });
  }
});

// ── API: Delete Media ──────────────────────────────────────────────────────────
app.delete("/api/media/:filename", async (req, res) => {
  try {
    const filename = req.params.filename;
    const safePath = path.resolve(UPLOADS_DIR, filename);

    // Prevent path traversal
    if (!safePath.startsWith(UPLOADS_DIR)) {
      return res.status(403).json({ error: "Ruta no permitida." });
    }

    await fs.unlink(safePath);
    res.json({ status: "ok" });
  } catch (error) {
    if (error.code === "ENOENT") {
      return res.status(404).json({ error: "Archivo no encontrado." });
    }
    res.status(500).json({ error: `No se pudo eliminar: ${error.message}` });
  }
});

// ── Multer error handler ───────────────────────────────────────────────────────
app.post("/api/mini-obs/frame", (req, res) => {
  try {
    const { frame, width, height } = req.body || {};

    if (typeof frame !== "string") {
      return res.status(400).json({ error: "Frame requerido." });
    }

    const match = frame.match(/^data:image\/jpeg;base64,([a-zA-Z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({ error: "Frame debe ser JPEG base64." });
    }

    const buffer = Buffer.from(match[1], "base64");
    if (buffer.length > 3 * 1024 * 1024) {
      return res.status(413).json({ error: "Frame demasiado grande." });
    }

    miniObsFrame = {
      buffer,
      width: Number(width) || 1280,
      height: Number(height) || 720,
      updatedAt: Date.now(),
    };

    res.json({ status: "ok", updatedAt: miniObsFrame.updatedAt });
  } catch (error) {
    res.status(500).json({ error: `No se pudo guardar frame: ${error.message}` });
  }
});

app.get("/api/mini-obs/state", (_req, res) => {
  res.json({
    hasFrame: Boolean(miniObsFrame),
    updatedAt: miniObsFrame?.updatedAt || 0,
    width: miniObsFrame?.width || 1280,
    height: miniObsFrame?.height || 720,
  });
});

app.get("/api/mini-obs/frame.jpg", (_req, res) => {
  if (!miniObsFrame) {
    return res.status(404).end();
  }

  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.send(miniObsFrame.buffer);
});

app.get("/api/mini-obs/public-url", async (_req, res) => {
  try {
    const response = await fetch("http://127.0.0.1:4040/api/tunnels");
    if (!response.ok) {
      return res.json({ publicUrl: null, error: "Ngrok no disponible." });
    }

    const payload = await response.json();
    const tunnels = Array.isArray(payload?.tunnels) ? payload.tunnels : [];
    const tunnel = tunnels.find((item) => {
      return item?.proto === "https" && String(item?.config?.addr || "").includes("5176");
    }) || tunnels.find((item) => item?.proto === "https");

    if (!tunnel?.public_url) {
      return res.json({ publicUrl: null, error: "No hay tunel HTTPS activo." });
    }

    const publicUrl = new URL(tunnel.public_url);
    publicUrl.searchParams.set("mode", "mini-output");
    res.json({ publicUrl: publicUrl.toString() });
  } catch (error) {
    res.json({ publicUrl: null, error: `No se pudo leer ngrok: ${error.message}` });
  }
});

app.get("/api/mini-obs/signal/broadcaster", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  miniObsBroadcaster = res;
  writeMiniObsSignal(res, { type: "connected" });

  req.on("close", () => {
    if (miniObsBroadcaster === res) {
      miniObsBroadcaster = null;
    }
  });
});

app.get("/api/mini-obs/signal/viewer/:viewerId", (req, res) => {
  const { viewerId } = req.params;

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  miniObsViewers.set(viewerId, res);
  writeMiniObsSignal(res, { type: "connected", viewerId });

  req.on("close", () => {
    miniObsViewers.delete(viewerId);
    if (miniObsBroadcaster) {
      writeMiniObsSignal(miniObsBroadcaster, { type: "viewer-disconnect", viewerId });
    }
  });
});

app.post("/api/mini-obs/signal", (req, res) => {
  const { target, viewerId, type, payload } = req.body || {};

  if (!target || !type) {
    return res.status(400).json({ error: "target y type requeridos." });
  }

  if (target === "broadcaster") {
    if (miniObsBroadcaster) {
      writeMiniObsSignal(miniObsBroadcaster, { type, viewerId, payload });
    }
    return res.json({ status: "ok" });
  }

  if (target === "viewer") {
    const viewer = miniObsViewers.get(viewerId);
    if (viewer) {
      writeMiniObsSignal(viewer, { type, viewerId, payload });
    }
    return res.json({ status: "ok" });
  }

  return res.status(400).json({ error: "target no valido." });
});

app.use((err, _req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "El archivo excede el limite de 200 MB." });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err) {
    return res.status(400).json({ error: err.message });
  }

  next();
});

// ── Static files (production build) ────────────────────────────────────────────
if (fsSync.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));

  // SPA fallback — any non-API route serves index.html
  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

// ── Start ──────────────────────────────────────────────────────────────────────
async function start() {
  await ensureDirectories();
  await loadConfig();

  app.listen(PORT, HOST, () => {
    console.log("");
    console.log("Panel y player signage disponibles.");
    console.log(`Escuchando en: http://${HOST}:${PORT}`);

    if (fsSync.existsSync(DIST_DIR)) {
      console.log(`Sirviendo build desde: ${DIST_DIR}`);
    } else {
      console.log("AVISO: No existe el build dist. Ejecuta `npm run build` primero.");
      console.log("En desarrollo, usa Vite en el puerto 5173 con proxy a este server.");
    }

    console.log("");
    console.log("Prueba en tu PC con una de estas URLs:");
    getLocalIPs().forEach((ip) => {
      console.log(`  - Panel:  http://${ip}:${PORT}/`);
      console.log(`  - Player: http://${ip}:${PORT}/?mode=player`);
    });
    console.log("");
    console.log("Configuracion compartida en runtime_data/signage-config.json");
    console.log("Archivos de media en uploads/");
    console.log("Presiona Ctrl+C para detener el servidor.");
    console.log("");
  });
}

start();
