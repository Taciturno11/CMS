const fs = require("node:fs");
const path = require("node:path");

const compiledServer = path.join(__dirname, "server", "dist", "index.js");

if (!fs.existsSync(compiledServer)) {
  console.error("No existe server/dist/index.js. Ejecuta `npm run build:server` primero.");
  process.exit(1);
}

require(compiledServer);
