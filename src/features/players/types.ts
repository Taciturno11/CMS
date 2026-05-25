import type { EntityId } from "../../types/common";

export type Player = {
  id: EntityId;
  screenId: EntityId;
  name: string;
  lastSeenAt?: string;
  status: "Online" | "Offline";
};
