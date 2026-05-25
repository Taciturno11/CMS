export type LocationStatus = "active" | "inactive";

export type LocationRecord = {
  id: string;
  client_id: string;
  name: string;
  address: string | null;
  status: LocationStatus;
  created_at: string;
  updated_at: string;
};

export type PublicLocation = {
  id: string;
  clientId: string;
  name: string;
  address: string | null;
  status: LocationStatus;
  createdAt: string;
  updatedAt: string;
};

export type CreateLocationPayload = {
  clientId: string;
  name: string;
  address?: string | null;
  status?: LocationStatus;
};

export type UpdateLocationPayload = {
  name?: string;
  address?: string | null;
  status?: LocationStatus;
};
