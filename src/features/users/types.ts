import type { EntityId } from "../../types/common";

export type UserRole = "super_admin" | "admin_unitek" | "soporte" | "cliente_admin" | "cliente_viewer";

export type User = {
  id: EntityId;
  name: string;
  email: string;
  role: UserRole;
  clientId?: EntityId;
  status: "active" | "inactive";
};
