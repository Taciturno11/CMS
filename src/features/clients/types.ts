import type { EntityId } from "../../types/common";

export type Client = {
  id: EntityId;
  name: string;
  plan: "Starter" | "Pro" | "Enterprise";
  status: "Activo" | "Revision";
};
