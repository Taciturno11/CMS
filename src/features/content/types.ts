import type { EntityId } from "../../types/common";

export type ContentItem = {
  id: EntityId;
  clientId: EntityId;
  name: string;
  type: "image" | "video";
  url: string;
};
