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

  listClientDevices = async (req: Request, res: Response) => {
    res.json(await this.deviceService.listClientDevices(req.authUser!));
  };

  getClientDevice = async (req: Request, res: Response) => {
    res.json(await this.deviceService.getClientDevice(req.authUser!, String(req.params.deviceId)));
  };

  updateClientDeviceContent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateClientDeviceContent(req.authUser!, String(req.params.deviceId), req.body));
  };

  updateClientDeviceScreen = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateClientDeviceScreen(req.authUser!, String(req.params.deviceId), String(req.params.screenId), req.body));
  };

  updateClientDeviceScreensLayout = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateClientDeviceScreensLayout(req.authUser!, String(req.params.deviceId), req.body));
  };

  updateClientDeviceScreensOrder = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateClientDeviceScreensOrder(req.authUser!, String(req.params.deviceId), req.body));
  };

  updateClientDeviceTvConfig = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateClientDeviceTvConfig(req.authUser!, String(req.params.deviceId), req.body));
  };

  getClientDeviceTvLiveEditorState = async (req: Request, res: Response) => {
    res.json(await this.deviceService.getClientDeviceTvLiveEditorState(req.authUser!, String(req.params.deviceId)));
  };

  saveClientDeviceTvLiveDraft = async (req: Request, res: Response) => {
    res.json(await this.deviceService.saveClientDeviceTvLiveDraft(req.authUser!, String(req.params.deviceId), req.body));
  };

  publishClientDeviceTvLive = async (req: Request, res: Response) => {
    res.json(await this.deviceService.publishClientDeviceTvLive(req.authUser!, String(req.params.deviceId), req.body));
  };

  discardClientDeviceTvLiveDraft = async (req: Request, res: Response) => {
    res.json(await this.deviceService.discardClientDeviceTvLiveDraft(req.authUser!, String(req.params.deviceId)));
  };

  getClientDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.getClientDeviceTvLiveEvent(req.authUser!, String(req.params.deviceId)));
  };

  saveClientDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.saveClientDeviceTvLiveEvent(req.authUser!, String(req.params.deviceId), req.body));
  };

  launchClientDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.launchClientDeviceTvLiveEvent(req.authUser!, String(req.params.deviceId), req.body));
  };

  stopClientDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.stopClientDeviceTvLiveEvent(req.authUser!, String(req.params.deviceId), req.body));
  };

  getDevice = async (req: Request, res: Response) => {
    res.json(await this.deviceService.getDevice(String(req.params.deviceId)));
  };

  deleteDevice = async (req: Request, res: Response) => {
    res.json(await this.deviceService.deleteDevice(String(req.params.deviceId)));
  };

  unlinkDevice = async (req: Request, res: Response) => {
    res.json(await this.deviceService.unlinkDevice(String(req.params.deviceId)));
  };

  activateDevice = async (req: Request, res: Response) => {
    res.json(await this.deviceService.activateDevice(req.body));
  };

  updateDeviceState = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceState(String(req.params.deviceId), req.body?.state as DeviceState));
  };

  updateDeviceDetails = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceDetails(String(req.params.deviceId), req.body));
  };

  updateDeviceScreen = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceScreen(String(req.params.deviceId), String(req.params.screenId), req.body));
  };

  updateDeviceScreensOrder = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceScreensOrder(String(req.params.deviceId), req.body));
  };

  updateDeviceScreensLayout = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceScreensLayout(String(req.params.deviceId), req.body));
  };

  updateDeviceContent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceContent(String(req.params.deviceId), req.body));
  };

  updateDeviceTvConfig = async (req: Request, res: Response) => {
    res.json(await this.deviceService.updateDeviceTvConfig(String(req.params.deviceId), req.body));
  };

  getDeviceTvLiveEditorState = async (req: Request, res: Response) => {
    res.json(await this.deviceService.getDeviceTvLiveEditorState(String(req.params.deviceId)));
  };

  saveDeviceTvLiveDraft = async (req: Request, res: Response) => {
    res.json(await this.deviceService.saveDeviceTvLiveDraft(String(req.params.deviceId), req.body, req.authUser?.userId));
  };

  publishDeviceTvLive = async (req: Request, res: Response) => {
    res.json(await this.deviceService.publishDeviceTvLive(String(req.params.deviceId), req.body, req.authUser?.userId));
  };

  discardDeviceTvLiveDraft = async (req: Request, res: Response) => {
    res.json(await this.deviceService.discardDeviceTvLiveDraft(String(req.params.deviceId)));
  };

  getDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.getDeviceTvLiveEvent(String(req.params.deviceId)));
  };

  saveDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.saveDeviceTvLiveEvent(String(req.params.deviceId), req.body, req.authUser?.userId));
  };

  launchDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.launchDeviceTvLiveEvent(String(req.params.deviceId), req.body, req.authUser?.userId));
  };

  stopDeviceTvLiveEvent = async (req: Request, res: Response) => {
    res.json(await this.deviceService.stopDeviceTvLiveEvent(String(req.params.deviceId), req.body, req.authUser?.userId));
  };

  receiveConfig = async (req: Request, res: Response) => {
    res.status(200).json(await this.deviceService.receiveDeviceConfig(req.body));
  };

  getLatestConfigRequest = async (_req: Request, res: Response) => {
    res.json(await this.deviceService.getLatestDeviceConfigRequest());
  };
}
