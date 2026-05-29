import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5174,
    allowedHosts: true,
    watch: {
      ignored: ["**/runtime_data/**"],
    },
    proxy: {
      "/api": "http://127.0.0.1:8080",
      "/devices": "http://127.0.0.1:8080",
      "/uploads": "http://127.0.0.1:8080",
    },
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    outDir: "dist",
  },
});
