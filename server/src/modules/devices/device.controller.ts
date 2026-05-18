import type { Request, Response } from "express";
import type { DeviceState } from "./device.types";
import type { DeviceService } from "./device.service";

export class DeviceController {
  constructor(private readonly deviceService: DeviceService) {}

  registerDevice = async (req: Request, res: Response) => {
    res.status(200).json(await this.deviceService.registerDevice(req.body));
  };

  getRuntimeConfig = async (req: Request, res: Response) => {
    const deviceId = typeof req.query.device_id === "string" ? req.query.device_id : "";
    res.json(await this.deviceService.getDeviceRuntimeConfig(deviceId));
  };

  receiveCapabilities = async (req: Request, res: Response) => {
    res.status(200).json(await this.deviceService.receiveCapabilities(req.body));
  };

  receiveStatus = async (req: Request, res: Response) => {
    res.status(200).json(await this.deviceService.receiveStatus(req.body));
  };

  listDevices = async (_req: Request, res: Response) => {
    res.json(await this.deviceService.listDevices());
  };

  getDevice = async (req: Request, res: Response) => {
    res.json(await this.deviceService.getDevice(String(req.params.deviceId)));
  };

  activateDevice = async (req: Request, res: Response) => {
    res.json(await this.deviceService.activateDevice(req.body));
  };

  updateDeviceState = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceState(String(req.params.deviceId), req.body?.state as DeviceState));
  };

  receiveConfig = async (req: Request, res: Response) => {
    res.status(200).json(await this.deviceService.receiveDeviceConfig(req.body));
  };

  getLatestConfigRequest = async (_req: Request, res: Response) => {
    res.json(await this.deviceService.getLatestDeviceConfigRequest());
  };
}
