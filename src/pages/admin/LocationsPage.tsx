import { FormEvent, useEffect, useMemo, useState } from "react";
import { MaterialIcon, StatusBadge } from "../../components/admin/adminShared";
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
  const [selectedClientId, setSelectedClientId] = useState("");
  const [form, setForm] = useState<LocationFormState>(emptyForm);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const clientStats = useMemo(() => {
    return clients.map((client) => {
      const clientLocations = locations.filter((location) => location.clientId === client.id);
      const activeLocations = clientLocations.filter((location) => location.status === "active").length;

      return {
        client,
        totalLocations: clientLocations.length,
        activeLocations,
        inactiveLocations: clientLocations.length - activeLocations,
      };
    });
  }, [clients, locations]);
  const selectedClient = useMemo(() => clients.find((client) => client.id === selectedClientId) ?? clients[0] ?? null, [clients, selectedClientId]);
  const selectedClientLocations = useMemo(() => {
    if (!selectedClient) return [];
    return locations.filter((location) => location.clientId === selectedClient.id);
  }, [locations, selectedClient]);
  const selectedClientActiveLocations = useMemo(() => selectedClientLocations.filter((location) => location.status === "active").length, [selectedClientLocations]);

  async function refreshData() {
    setIsLoading(true);
    setError("");

    try {
      const [nextClients, nextLocations] = await Promise.all([listClients(), listLocations()]);
      setClients(nextClients);
      setLocations(nextLocations);
      setSelectedClientId((current) => current || nextClients[0]?.id || "");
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
    setForm({ ...emptyForm, clientId: selectedClient?.id ?? clients[0]?.id ?? "" });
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
      <section className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-950">Clientes</p>
            <p className="mt-1 text-sm text-slate-500">Vista compacta por cuenta comercial.</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{clients.length} clientes registrados</span>
        </div>

        {isLoading ? (
          <Card>
            <p className="text-sm text-slate-500">Cargando clientes...</p>
          </Card>
        ) : clients.length === 0 ? (
          <Card className="border-dashed text-center">
            <MaterialIcon className="text-4xl text-slate-400">groups</MaterialIcon>
            <p className="mt-2 font-semibold text-slate-950">Sin clientes</p>
            <p className="mt-1 text-sm text-slate-500">Crea clientes antes de registrar sedes.</p>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {clientStats.map((item) => {
              const isSelected = selectedClient?.id === item.client.id;
              return (
                <button
                  key={item.client.id}
                  className={`group rounded-xl border p-3 text-left shadow-sm transition ${
                    isSelected
                      ? "border-blue-400 bg-blue-50 shadow-lg shadow-blue-100 ring-4 ring-blue-500/10"
                      : "border-slate-300 bg-white shadow-md shadow-slate-200/70 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg"
                  }`}
                  type="button"
                  onClick={() => setSelectedClientId(item.client.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-950">{item.client.name}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        <span className="font-semibold uppercase tracking-[0.12em] text-slate-400">RUC:</span> {item.client.taxId || "Sin RUC"}
                      </p>
                    </div>
                    <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${item.client.status === "active" ? "bg-emerald-500" : "bg-slate-300"}`} />
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-2xl font-semibold tracking-tight text-slate-950">{item.totalLocations}</p>
                      <p className="text-xs font-medium text-slate-500">sedes</p>
                    </div>
                    <div className="text-right text-[11px] font-semibold text-slate-500">
                      <p className="text-emerald-700">{item.activeLocations} activas</p>
                      <p>{item.inactiveLocations} inactivas</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <Button variant="primary" onClick={openCreateForm}>
          <MaterialIcon className="text-base">add_location_alt</MaterialIcon>
          Nueva sede
        </Button>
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
      ) : !selectedClient ? (
        <Card className="border-dashed text-center">
          <MaterialIcon className="text-4xl text-slate-400">storefront</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Selecciona o crea un cliente</p>
          <p className="mt-1 text-sm text-slate-500">Las sedes se organizan por cliente.</p>
        </Card>
      ) : selectedClientLocations.length === 0 ? (
        <Card className="border-dashed text-center">
          <MaterialIcon className="text-4xl text-slate-400">storefront</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Sin sedes para {selectedClient.name}</p>
          <p className="mt-1 text-sm text-slate-500">Crea la primera sede de este cliente.</p>
          <div className="mt-4">
            <Button variant="primary" onClick={openCreateForm}>
              <MaterialIcon className="text-base">add_location_alt</MaterialIcon>
              Nueva sede
            </Button>
          </div>
        </Card>
      ) : (
        <section className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Sedes del cliente</p>
              <h3 className="mt-1 text-lg font-semibold text-slate-950">{selectedClient.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{selectedClientLocations.length} sedes registradas en esta cuenta.</p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">{selectedClientActiveLocations} activas</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600">
                {selectedClientLocations.length - selectedClientActiveLocations} inactivas
              </span>
            </div>
          </div>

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
              {selectedClientLocations.map((location) => (
                <tr key={location.id}>
                  <td className="px-4 py-3 font-semibold text-slate-950">{location.name}</td>
                  <td className="px-4 py-3 text-slate-600">{selectedClient.name}</td>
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
              ))}
            </tbody>
          </Table>
        </section>
      )}
    </section>
  );
}
