import type { EntityId } from "../../types/common";

export type Screen = {
  id: EntityId;
  locationId: EntityId;
  name: string;
  orientation: "Horizontal" | "Vertical";
  status: "Online" | "Offline";
};
