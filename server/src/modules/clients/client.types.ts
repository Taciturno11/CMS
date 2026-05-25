export type ClientStatus = "active" | "inactive";

export type ClientRecord = {
  id: string;
  name: string;
  tax_id: string | null;
  status: ClientStatus;
  created_at: string;
  updated_at: string;
};

export type PublicClient = {
  id: string;
  name: string;
  taxId: string | null;
  status: ClientStatus;
  createdAt: string;
  updatedAt: string;
};

export type CreateClientPayload = {
  name: string;
  taxId?: string | null;
  status?: ClientStatus;
};

export type UpdateClientPayload = {
  name?: string;
  taxId?: string | null;
  status?: ClientStatus;
};
