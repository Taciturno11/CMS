import type { DeviceState } from "../devices/device.types";
import type { ScreenListFilters } from "./screen.types";

const validStates: DeviceState[] = ["provisioning", "identify_screens", "ready"];

function badRequest(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 400;
  return error;
}

function readOptionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function validateScreenListFilters(query: Record<string, unknown>): ScreenListFilters {
  const state = readOptionalString(query.state);

  if (state && !validStates.includes(state as DeviceState)) {
    throw badRequest("state invalido.");
  }

  return {
    clientId: readOptionalString(query.clientId),
    locationId: readOptionalString(query.locationId),
    state: state as DeviceState | undefined,
  };
}
