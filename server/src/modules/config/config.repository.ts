import fs from "node:fs/promises";

export type SignageConfig = Record<string, unknown>;

export class ConfigRepository {
  constructor(private readonly configFile: string) {}

  async read(): Promise<SignageConfig> {
    try {
      const raw = await fs.readFile(this.configFile, "utf8");
      return raw ? (JSON.parse(raw) as SignageConfig) : {};
    } catch {
      return {};
    }
  }

  async write(payload: SignageConfig) {
    await fs.writeFile(this.configFile, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  }
}
