import { FormEvent, useEffect, useMemo, useState } from "react";
import { MaterialIcon, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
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
  const [selectedClientFilter, setSelectedClientFilter] = useState("");
  const [form, setForm] = useState<LocationFormState>(emptyForm);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const clientById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const visibleLocations = useMemo(() => {
    if (!selectedClientFilter) return locations;
    return locations.filter((location) => location.clientId === selectedClientFilter);
  }, [locations, selectedClientFilter]);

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
    setForm({ ...emptyForm, clientId: clients[0]?.id ?? "" });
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Administracion</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Sedes</h2>
          <p className="mt-1 text-sm text-slate-500">Locales reales asociados a clientes.</p>
        </div>
        <Button variant="primary" onClick={openCreateForm}>
          <MaterialIcon className="text-base">add_location_alt</MaterialIcon>
          Nueva sede
        </Button>
      </div>

      <Card>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_260px] md:items-end">
          <div>
            <p className="text-sm font-semibold text-slate-950">Filtro por cliente</p>
            <p className="mt-1 text-sm text-slate-500">Muestra todas las sedes o solo las de una cuenta.</p>
          </div>
          <select
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
            value={selectedClientFilter}
            onChange={(event) => setSelectedClientFilter(event.target.value)}
          >
            <option value="">Todos los clientes</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {feedback ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{feedback}</div> : null}
      {error ? <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div> : null}

      {isFormOpen ? (
        <Card>
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold text-slate-950">{editingLocation ? "Editar sede" : "Crear sede"}</h3>
              <Button disabled={isSubmitting} onClick={() => setIsFormOpen(false)}>
                Cancelar
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)_160px]">
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Cliente</span>
                <select
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  disabled={Boolean(editingLocation)}
                  value={form.clientId}
                  onChange={(event) => setForm((current) => ({ ...current, clientId: event.target.value }))}
                >
                  <option value="">Seleccionar cliente</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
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
                <select
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
                  value={form.status}
                  onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as LocationStatus }))}
                >
                  <option value="active">Activa</option>
                  <option value="inactive">Inactiva</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end">
              <Button disabled={isSubmitting} type="submit" variant="primary">
                {isSubmitting ? "Guardando..." : editingLocation ? "Guardar cambios" : "Crear sede"}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Cargando sedes...</p>
        </Card>
      ) : visibleLocations.length === 0 ? (
        <Card className="border-dashed text-center">
          <MaterialIcon className="text-4xl text-slate-400">storefront</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Sin sedes</p>
          <p className="mt-1 text-sm text-slate-500">Crea sedes asociadas a clientes reales.</p>
        </Card>
      ) : (
        <Table>
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
            <tr>
              <th className="px-4 py-3">Sede</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Direccion</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {visibleLocations.map((location) => (
              <tr key={location.id}>
                <td className="px-4 py-3 font-semibold text-slate-950">{location.name}</td>
                <td className="px-4 py-3 text-slate-600">{clientById.get(location.clientId)?.name ?? location.clientId}</td>
                <td className="px-4 py-3 text-slate-500">{location.address || "Sin direccion"}</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={statusTone(location.status)}>{location.status === "active" ? "Activa" : "Inactiva"}</StatusBadge>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button onClick={() => openEditForm(location)}>
                    <MaterialIcon className="text-base">edit_location_alt</MaterialIcon>
                    Editar
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}
