import type { Response } from "express";
import type { ConfigRepository, SignageConfig } from "./config.repository";

export class ConfigService {
  private cache: SignageConfig = {};
  private readonly clients = new Set<Response>();

  constructor(private readonly repository: ConfigRepository) {}

  async load() {
    this.cache = await this.repository.read();
  }

  getConfig() {
    return this.cache;
  }

  async saveConfig(payload: SignageConfig) {
    this.cache = payload;
    await this.repository.write(payload);
    this.broadcast(payload);
  }

  addStreamClient(response: Response) {
    response.write(`data: ${JSON.stringify(this.cache)}\n\n`);
    this.clients.add(response);
  }

  removeStreamClient(response: Response) {
    this.clients.delete(response);
  }

  private broadcast(payload: SignageConfig) {
    const data = `data: ${JSON.stringify(payload)}\n\n`;
    this.clients.forEach((response) => response.write(data));
  }
}
