import type { EntityId } from "../../types/common";

export type Campaign = {
  id: EntityId;
  clientId: EntityId;
  name: string;
  status: "Borrador" | "Programada" | "Publicada";
};
