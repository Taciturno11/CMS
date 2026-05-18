import fs from "node:fs/promises";

export async function ensureJsonFile(filePath: string, initialValue = "{}") {
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, `${initialValue}\n`, "utf8");
  }
}
