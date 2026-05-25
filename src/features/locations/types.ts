import type { EntityId } from "../../types/common";

export type Location = {
  id: EntityId;
  clientId: EntityId;
  name: string;
  address: string;
  status: "Operativa" | "Revision";
};
