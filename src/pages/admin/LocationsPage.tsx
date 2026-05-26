import { FormEvent, useEffect, useMemo, useState } from "react";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Select from "../../components/ui/Select";
import Table from "../../components/ui/Table";
import { listClients, type Client } from "../../features/clients/clientApi";
import { createLocation, listLocations, updateLocation, type Location, type LocationStatus } from "../../features/locations/locationApi";

type LocationFormState = {
  clientId: string;
  name: string;
  address: string;
  status: LocationStatus;
};

const emptyForm: LocationFormState = {
  clientId: "",
  name: "",
  address: "",
  status: "active",
};

function friendlyError(error: unknown) {
  return error instanceof Error && error.message ? error.message : "No se pudo completar la accion.";
}

function statusTone(status: LocationStatus) {
  return status === "active" ? "success" : "neutral";
}

export default function LocationsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | LocationStatus>("all");
  const [form, setForm] = useState<LocationFormState>(emptyForm);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const clientById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const totals = useMemo(() => {
    const active = locations.filter((location) => location.status === "active").length;
    return { total: locations.length, active, inactive: locations.length - active };
  }, [locations]);
  const filteredLocations = useMemo(() => {
    const query = search.trim().toLowerCase();
    return locations.filter((location) => {
      const clientName = clientById.get(location.clientId)?.name ?? location.clientId;
      const matchesSearch =
        !query || location.name.toLowerCase().includes(query) || (location.address ?? "").toLowerCase().includes(query) || clientName.toLowerCase().includes(query);
      const matchesClient = clientFilter === "all" || location.clientId === clientFilter;
      const matchesStatus = statusFilter === "all" || location.status === statusFilter;
      return matchesSearch && matchesClient && matchesStatus;
    });
  }, [clientById, clientFilter, locations, search, statusFilter]);

  async function refreshData() {
    setIsLoading(true);
    setError("");

    try {
      const [nextClients, nextLocations] = await Promise.all([listClients(), listLocations()]);
      setClients(nextClients);
      setLocations(nextLocations);
    } catch (nextError) {
      setError(friendlyError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void refreshData();
  }, []);

  function openCreateForm() {
    setForm({ ...emptyForm, clientId: clientFilter !== "all" ? clientFilter : clients[0]?.id ?? "" });
    setEditingLocation(null);
    setFeedback("");
    setError("");
    setIsFormOpen(true);
  }

  function openEditForm(location: Location) {
    setForm({
      clientId: location.clientId,
      name: location.name,
      address: location.address ?? "",
      status: location.status,
    });
    setEditingLocation(location);
    setFeedback("");
    setError("");
    setIsFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.clientId) {
      setError("Cliente es obligatorio.");
      return;
    }
    if (!form.name.trim()) {
      setError("Nombre de sede es obligatorio.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setFeedback("");

    try {
      if (editingLocation) {
        await updateLocation(editingLocation.id, {
          name: form.name.trim(),
          address: form.address.trim() || null,
          status: form.status,
        });
        setFeedback("Sede actualizada.");
      } else {
        await createLocation({
          clientId: form.clientId,
          name: form.name.trim(),
          address: form.address.trim() || null,
          status: form.status,
        });
        setFeedback("Sede creada.");
      }

      setIsFormOpen(false);
      await refreshData();
    } catch (nextError) {
      setError(friendlyError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-3">
        <StatsCard label="Total" value={totals.total} supporting="Sedes registradas" icon="storefront" tone="blue" />
        <StatsCard label="Activas" value={totals.active} supporting="Locales operativos" icon="verified" tone="emerald" />
        <StatsCard label="Inactivas" value={totals.inactive} supporting="Locales pausados" icon="pause_circle" tone="amber" />
      </div>

      {feedback ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{feedback}</div> : null}
      {error ? <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div> : null}

      {isFormOpen ? (
        <Modal
          title={editingLocation ? "Editar sede" : "Crear sede"}
          description="Asocia la sede a un cliente y define su estado operativo."
          maxWidth="max-w-4xl"
          onClose={() => setIsFormOpen(false)}
        >
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 md:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)_160px]">
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Cliente</span>
                <Select
                  disabled={Boolean(editingLocation)}
                  value={form.clientId}
                  options={[
                    { label: "Seleccionar cliente", value: "" },
                    ...clients.map((client) => ({
                      label: client.taxId ? `${client.name} - RUC: ${client.taxId}` : `${client.name} - Sin RUC`,
                      value: client.id,
                    })),
                  ]}
                  onChange={(value) => setForm((current) => ({ ...current, clientId: value }))}
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Nombre</span>
                <Input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Sede Centro" />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Direccion</span>
                <Input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} placeholder="Av. Principal 123" />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Estado</span>
                <Select
                  value={form.status}
                  options={[
                    { label: "Activa", value: "active" },
                    { label: "Inactiva", value: "inactive" },
                  ]}
                  onChange={(value) => setForm((current) => ({ ...current, status: value as LocationStatus }))}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button disabled={isSubmitting} onClick={() => setIsFormOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={isSubmitting} type="submit" variant="primary">
                {isSubmitting ? "Guardando..." : editingLocation ? "Guardar cambios" : "Crear sede"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Cargando sedes...</p>
        </Card>
      ) : locations.length === 0 ? (
        <Card className="border-dashed text-center">
          <MaterialIcon className="text-4xl text-slate-400">storefront</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Sin sedes</p>
          <p className="mt-1 text-sm text-slate-500">Crea la primera sede asociada a un cliente.</p>
        </Card>
      ) : (
        <section className="grid gap-3">
          <Card>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_220px_180px_auto] xl:items-end">
              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Buscar</span>
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Sede, cliente o direccion" />
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Cliente</span>
                <Select
                  value={clientFilter}
                  options={[{ label: "Todos los clientes", value: "all" }, ...clients.map((client) => ({ label: client.name, value: client.id }))]}
                  onChange={setClientFilter}
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Estado</span>
                <Select
                  value={statusFilter}
                  options={[
                    { label: "Todas", value: "all" },
                    { label: "Activas", value: "active" },
                    { label: "Inactivas", value: "inactive" },
                  ]}
                  onChange={(value) => setStatusFilter(value as "all" | LocationStatus)}
                />
              </label>
              <Button className="justify-center" variant="primary" onClick={openCreateForm}>
                <MaterialIcon className="text-base">add_location_alt</MaterialIcon>
                Nueva sede
              </Button>
            </div>
          </Card>

          <Table>
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
              <tr>
                <th className="px-4 py-3">Sede</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Direccion</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Actualizado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLocations.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-center text-sm text-slate-500" colSpan={6}>
                    No hay sedes que coincidan con los filtros.
                  </td>
                </tr>
              ) : (
                filteredLocations.map((location) => (
                  <tr key={location.id}>
                    <td className="px-4 py-3 font-semibold text-slate-950">{location.name}</td>
                    <td className="px-4 py-3 text-slate-600">{clientById.get(location.clientId)?.name ?? location.clientId}</td>
                    <td className="px-4 py-3 text-slate-500">{location.address || "Sin direccion"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={statusTone(location.status)}>{location.status === "active" ? "Activa" : "Inactiva"}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{new Date(location.updatedAt).toLocaleDateString("es-PE")}</td>
                    <td className="px-4 py-3 text-right">
                      <Button onClick={() => openEditForm(location)}>
                        <MaterialIcon className="text-base">edit_location_alt</MaterialIcon>
                        Editar
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </section>
      )}
    </section>
  );
}
