import { FormEvent, useEffect, useMemo, useState } from "react";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import Table from "../../components/ui/Table";
import Toast from "../../components/ui/Toast";
import { createClient, listClients, updateClient, type Client, type ClientStatus } from "../../features/clients/clientApi";
import { usePagination } from "../../hooks/usePagination";

type ClientFormState = {
  name: string;
  taxId: string;
  status: ClientStatus;
};

const emptyForm: ClientFormState = {
  name: "",
  taxId: "",
  status: "active",
};

function friendlyError(error: unknown) {
  return error instanceof Error && error.message ? error.message : "No se pudo completar la accion.";
}

function statusTone(status: ClientStatus) {
  return status === "active" ? "success" : "neutral";
}

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ClientStatus>("all");
  const [form, setForm] = useState<ClientFormState>(emptyForm);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isFeedbackLeaving, setIsFeedbackLeaving] = useState(false);

  const totals = useMemo(() => {
    const active = clients.filter((client) => client.status === "active").length;
    return { total: clients.length, active, inactive: clients.length - active };
  }, [clients]);
  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase();
    return clients.filter((client) => {
      const matchesSearch = !query || client.name.toLowerCase().includes(query) || (client.taxId ?? "").toLowerCase().includes(query);
      const matchesStatus = statusFilter === "all" || client.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [clients, search, statusFilter]);
  const clientsPagination = usePagination(filteredClients, [search, statusFilter]);

  async function refreshClients() {
    setIsLoading(true);
    setError("");

    try {
      setClients(await listClients());
    } catch (nextError) {
      setError(friendlyError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void refreshClients();
  }, []);

  useEffect(() => {
    if (!feedback && !error) return;
    setIsFeedbackLeaving(false);

    const timeoutId = window.setTimeout(() => {
      setIsFeedbackLeaving(true);
    }, 2800);

    return () => window.clearTimeout(timeoutId);
  }, [feedback, error]);

  useEffect(() => {
    if ((!feedback && !error) || !isFeedbackLeaving) return;

    const timeoutId = window.setTimeout(() => {
      setFeedback("");
      setError("");
      setIsFeedbackLeaving(false);
    }, 240);

    return () => window.clearTimeout(timeoutId);
  }, [feedback, error, isFeedbackLeaving]);

  function openCreateForm() {
    setForm(emptyForm);
    setEditingClient(null);
    setFeedback("");
    setError("");
    setIsFormOpen(true);
  }

  function openEditForm(client: Client) {
    setForm({
      name: client.name,
      taxId: client.taxId ?? "",
      status: client.status,
    });
    setEditingClient(client);
    setFeedback("");
    setError("");
    setIsFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Nombre es obligatorio.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setFeedback("");

    try {
      const payload = {
        name: form.name.trim(),
        taxId: form.taxId.trim() || null,
        status: form.status,
      };

      if (editingClient) {
        await updateClient(editingClient.id, payload);
        setFeedback("Cliente actualizado.");
      } else {
        await createClient(payload);
        setFeedback("Cliente creado.");
      }

      setIsFormOpen(false);
      await refreshClients();
    } catch (nextError) {
      setError(friendlyError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-3">
        <StatsCard label="Total" value={totals.total} supporting="Clientes registrados" icon="groups" tone="blue" />
        <StatsCard label="Activos" value={totals.active} supporting="Cuentas operativas" icon="verified" tone="emerald" />
        <StatsCard label="Inactivos" value={totals.inactive} supporting="Cuentas pausadas" icon="pause_circle" tone="amber" />
      </div>

      {feedback || error ? (
        <Toast
          message={feedback || error}
          tone={error ? "error" : "success"}
          isLeaving={isFeedbackLeaving}
          onClose={() => {
            setIsFeedbackLeaving(true);
          }}
        />
      ) : null}

      {isFormOpen ? (
        <Modal
          title={editingClient ? "Editar cliente" : "Crear cliente"}
          description="Completa los datos comerciales del cliente."
          onClose={() => setIsFormOpen(false)}
        >
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px_180px]">
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Nombre</span>
                <Input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Chicken Brasa" />
              </div>
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">RUC / taxId</span>
                <Input value={form.taxId} onChange={(event) => setForm((current) => ({ ...current, taxId: event.target.value }))} placeholder="20600000000" />
              </div>
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Estado</span>
                <Select
                  value={form.status}
                  options={[
                    { label: "Activo", value: "active" },
                    { label: "Inactivo", value: "inactive" },
                  ]}
                  onChange={(value) => setForm((current) => ({ ...current, status: value as ClientStatus }))}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button disabled={isSubmitting} onClick={() => setIsFormOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={isSubmitting} type="submit" variant="primary">
                {isSubmitting ? "Guardando..." : editingClient ? "Guardar cambios" : "Crear cliente"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Cargando clientes...</p>
        </Card>
      ) : clients.length === 0 ? (
        <Card className="border-dashed text-center">
          <MaterialIcon className="text-4xl text-slate-400">groups</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Sin clientes</p>
          <p className="mt-1 text-sm text-slate-500">Crea la primera cuenta comercial para asociar sedes y usuarios.</p>
        </Card>
      ) : (
        <section className="grid gap-3">
          <Card>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Buscar</span>
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por cliente o RUC" />
              </div>
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Estado</span>
                <Select
                  value={statusFilter}
                  options={[
                    { label: "Todos", value: "all" },
                    { label: "Activos", value: "active" },
                    { label: "Inactivos", value: "inactive" },
                  ]}
                  onChange={(value) => setStatusFilter(value as "all" | ClientStatus)}
                />
              </div>
              <Button className="justify-center" variant="primary" onClick={openCreateForm}>
                <MaterialIcon className="text-base">add</MaterialIcon>
                Nuevo cliente
              </Button>
            </div>
          </Card>

          <Table>
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Tax ID</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Actualizado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredClients.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-center text-sm text-slate-500" colSpan={5}>
                    No hay clientes que coincidan con los filtros.
                  </td>
                </tr>
              ) : (
                clientsPagination.paginatedItems.map((client) => (
                  <tr key={client.id}>
                    <td className="px-4 py-3 font-semibold text-slate-950">{client.name}</td>
                    <td className="px-4 py-3 text-slate-500">{client.taxId || "Sin dato"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={statusTone(client.status)}>{client.status === "active" ? "Activo" : "Inactivo"}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{new Date(client.updatedAt).toLocaleString("es-PE")}</td>
                    <td className="px-4 py-3 text-right">
                      <Button onClick={() => openEditForm(client)}>
                        <MaterialIcon className="text-base">edit</MaterialIcon>
                        Editar
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination
            page={clientsPagination.page}
            pageSize={clientsPagination.pageSize}
            totalItems={clientsPagination.totalItems}
            totalPages={clientsPagination.totalPages}
            itemLabel="clientes"
            onPageChange={clientsPagination.setPage}
          />
        </section>
      )}
    </section>
  );
}
