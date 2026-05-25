import type { EntityId } from "../../types/common";

export type Incident = {
  id: EntityId;
  clientId: EntityId;
  title: string;
  severity: "Baja" | "Media" | "Alta";
  status: "open" | "closed";
};
