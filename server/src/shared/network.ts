import os from "node:os";

export function getLocalIPs() {
  const ips = new Set(["127.0.0.1"]);
  const interfaces = os.networkInterfaces();

  Object.values(interfaces).forEach((entries) => {
    (entries ?? []).forEach((entry) => {
      if (entry.family === "IPv4" && !entry.internal) {
        ips.add(entry.address);
      }
    });
  });

  return Array.from(ips).sort();
}
