import { FormEvent, useEffect, useMemo, useState } from "react";
import type { AuthUserRole } from "../../api/auth.api";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import Table from "../../components/ui/Table";
import Toast from "../../components/ui/Toast";
import { listClients, type Client } from "../../features/clients/clientApi";
import { listLocations, type Location } from "../../features/locations/locationApi";
import { createUser, listUsers, updateUser, updateUserPassword, type ManagedUser } from "../../features/users/userApi";
import { usePagination } from "../../hooks/usePagination";

type UserFormState = {
  name: string;
  email: string;
  password: string;
  role: AuthUserRole;
  clientId: string;
  isActive: boolean;
  locationIds: string[];
};

const emptyForm: UserFormState = {
  name: "",
  email: "",
  password: "",
  role: "usuario_cliente",
  clientId: "",
  isActive: true,
  locationIds: [],
};

function friendlyError(error: unknown) {
  return error instanceof Error && error.message ? error.message : "No se pudo completar la accion.";
}

function roleLabel(role: AuthUserRole) {
  if (role === "operador_eventos") return "Operador de eventos";
  return role === "admin_unitek" ? "Admin Unitek" : "Usuario cliente";
}

export default function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | AuthUserRole>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [twoFactorFilter, setTwoFactorFilter] = useState<"all" | "enabled" | "disabled">("all");
  const [form, setForm] = useState<UserFormState>(emptyForm);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [passwordUser, setPasswordUser] = useState<ManagedUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPasswordFormOpen, setIsPasswordFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isFeedbackLeaving, setIsFeedbackLeaving] = useState(false);

  const clientById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const totals = useMemo(() => {
    const active = users.filter((user) => user.isActive).length;
    const admins = users.filter((user) => user.role === "admin_unitek").length;
    return { total: users.length, active, admins, clientUsers: users.length - admins };
  }, [users]);
  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => {
      const clientName = user.clientId ? clientById.get(user.clientId)?.name ?? user.clientId : "Unitek";
      const matchesSearch =
        !query || user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query) || clientName.toLowerCase().includes(query);
      const matchesRole = roleFilter === "all" || user.role === roleFilter;
      const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? user.isActive : !user.isActive);
      const matchesTwoFactor = twoFactorFilter === "all" || (twoFactorFilter === "enabled" ? user.twoFactorEnabled : !user.twoFactorEnabled);
      return matchesSearch && matchesRole && matchesStatus && matchesTwoFactor;
    });
  }, [clientById, roleFilter, search, statusFilter, twoFactorFilter, users]);
  const usersPagination = usePagination(filteredUsers, [search, roleFilter, statusFilter, twoFactorFilter]);

  async function refreshData() {
    setIsLoading(true);
    setError("");

    try {
      const [nextUsers, nextClients, nextLocations] = await Promise.all([listUsers(), listClients(), listLocations()]);
      setUsers(nextUsers);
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
    setForm({ ...emptyForm, clientId: clients[0]?.id ?? "", locationIds: [] });
    setEditingUser(null);
    setFeedback("");
    setError("");
    setIsFormOpen(true);
  }

  function openEditForm(user: ManagedUser) {
    setForm({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      clientId: user.clientId ?? "",
      isActive: user.isActive,
      locationIds: user.locationIds ?? [],
    });
    setEditingUser(user);
    setFeedback("");
    setError("");
    setIsFormOpen(true);
  }

  function openPasswordForm(user: ManagedUser) {
    setPasswordUser(user);
    setNewPassword("");
    setFeedback("");
    setError("");
    setIsPasswordFormOpen(true);
  }

  function updateRole(role: AuthUserRole) {
    setForm((current) => ({
      ...current,
      role,
      clientId: role === "admin_unitek" ? "" : current.clientId || clients[0]?.id || "",
      locationIds: role === "operador_eventos" ? current.locationIds : [],
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Nombre es obligatorio.");
      return;
    }
    if (!form.email.trim()) {
      setError("Email es obligatorio.");
      return;
    }
    if (!editingUser && !form.password.trim()) {
      setError("Password es obligatorio al crear usuario.");
      return;
    }
    if (form.role !== "admin_unitek" && !form.clientId) {
      setError("Cliente es obligatorio.");
      return;
    }
    if (form.role === "operador_eventos" && form.locationIds.length === 0) {
      setError("Selecciona al menos una sede para el operador.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setFeedback("");

    try {
      if (editingUser) {
        await updateUser(editingUser.id, {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          clientId: form.role === "admin_unitek" ? null : form.clientId,
          locationIds: form.role === "operador_eventos" ? form.locationIds : [],
          isActive: form.isActive,
        });
        setFeedback("Usuario actualizado.");
      } else {
        await createUser({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          clientId: form.role === "admin_unitek" ? null : form.clientId,
          locationIds: form.role === "operador_eventos" ? form.locationIds : [],
        });
        setFeedback("Usuario creado.");
      }

      setIsFormOpen(false);
      await refreshData();
    } catch (nextError) {
      setError(friendlyError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordUser || !newPassword.trim()) {
      setError("Nueva password es obligatoria.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setFeedback("");

    try {
      await updateUserPassword(passwordUser.id, newPassword);
      setFeedback("Password actualizada.");
      setIsPasswordFormOpen(false);
      await refreshData();
    } catch (nextError) {
      setError(friendlyError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-4">
        <StatsCard label="Total" value={totals.total} supporting="Usuarios registrados" icon="manage_accounts" tone="blue" />
        <StatsCard label="Activos" value={totals.active} supporting="Con acceso habilitado" icon="how_to_reg" tone="emerald" />
        <StatsCard label="Admins" value={totals.admins} supporting="Equipo Unitek" icon="admin_panel_settings" tone="sky" />
        <StatsCard label="Clientes" value={totals.clientUsers} supporting="Usuarios cliente" icon="person" tone="amber" />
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
          title={editingUser ? "Editar usuario" : "Crear usuario"}
          description="Configura acceso, rol y cliente asociado."
          maxWidth="max-w-4xl"
          onClose={() => setIsFormOpen(false)}
        >
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Nombre</span>
                <Input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Gerente Pollos Norte" />
              </div>
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Email</span>
                <Input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} placeholder="usuario@empresa.com" />
              </div>
              {!editingUser ? (
                <div className="grid gap-2">
                  <span className="text-sm font-medium text-slate-700">Password inicial</span>
                  <Input type="password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} placeholder="PasswordInicial" />
                </div>
              ) : null}
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Rol</span>
                <Select
                  value={form.role}
                  options={[
                    { label: "admin_unitek", value: "admin_unitek" },
                    { label: "usuario_cliente", value: "usuario_cliente" },
                    { label: "Operador de eventos", value: "operador_eventos" },
                  ]}
                  onChange={(value) => updateRole(value as AuthUserRole)}
                />
              </div>
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Cliente</span>
                <Select
                  disabled={form.role === "admin_unitek"}
                  value={form.role === "admin_unitek" ? "" : form.clientId}
                  options={[{ label: "Seleccionar cliente", value: "" }, ...clients.map((client) => ({ label: client.name, value: client.id }))]}
                  onChange={(value) => setForm((current) => ({ ...current, clientId: value, locationIds: [] }))}
                />
              </div>
              {form.role === "operador_eventos" ? (
                <div className="grid gap-2 md:col-span-2 xl:col-span-3">
                  <span className="text-sm font-medium text-slate-700">Sedes asignadas</span>
                  <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {locations.filter((location) => location.clientId === form.clientId).map((location) => (
                      <label key={location.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                        <input
                          className="h-4 w-4 accent-blue-600"
                          type="checkbox"
                          checked={form.locationIds.includes(location.id)}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              locationIds: event.target.checked
                                ? [...current.locationIds, location.id]
                                : current.locationIds.filter((id) => id !== location.id),
                            }))
                          }
                        />
                        {location.name}
                      </label>
                    ))}
                    {!locations.some((location) => location.clientId === form.clientId) ? (
                      <p className="text-sm text-slate-500">Este cliente no tiene sedes disponibles.</p>
                    ) : null}
                  </div>
                </div>
              ) : null}
              <div className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Estado</span>
                <Select
                  value={form.isActive ? "active" : "inactive"}
                  options={[
                    { label: "Activo", value: "active" },
                    { label: "Inactivo", value: "inactive" },
                  ]}
                  onChange={(value) => setForm((current) => ({ ...current, isActive: value === "active" }))}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button disabled={isSubmitting} onClick={() => setIsFormOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={isSubmitting} type="submit" variant="primary">
                {isSubmitting ? "Guardando..." : editingUser ? "Guardar cambios" : "Crear usuario"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {isPasswordFormOpen && passwordUser ? (
        <Modal
          title="Cambiar password"
          description={passwordUser.email}
          maxWidth="max-w-xl"
          onClose={() => setIsPasswordFormOpen(false)}
        >
          <form className="grid gap-4" onSubmit={handlePasswordSubmit}>
            <div className="grid max-w-lg gap-2">
              <span className="text-sm font-medium text-slate-700">Nueva Contraseña</span>
              <Input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="nueva contraseña" />
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button disabled={isSubmitting} onClick={() => setIsPasswordFormOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={isSubmitting} type="submit" variant="primary">
                {isSubmitting ? "Actualizando..." : "Actualizar contraseña"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Cargando usuarios...</p>
        </Card>
      ) : users.length === 0 ? (
        <Card className="border-dashed text-center">
          <MaterialIcon className="text-4xl text-slate-400">manage_accounts</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Sin usuarios</p>
          <p className="mt-1 text-sm text-slate-500">Crea usuarios reales para administrar accesos.</p>
        </Card>
      ) : (
        <section className="grid gap-3">
          <Card>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_160px_160px_160px_auto] xl:items-end">
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Buscar</span>
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, email o cliente" />
              </div>
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Rol</span>
                <Select
                  value={roleFilter}
                  options={[
                    { label: "Todos", value: "all" },
                    { label: "admin_unitek", value: "admin_unitek" },
                    { label: "usuario_cliente", value: "usuario_cliente" },
                    { label: "operador_eventos", value: "operador_eventos" },
                  ]}
                  onChange={(value) => setRoleFilter(value as "all" | AuthUserRole)}
                />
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
                  onChange={(value) => setStatusFilter(value as "all" | "active" | "inactive")}
                />
              </div>
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">2FA</span>
                <Select
                  value={twoFactorFilter}
                  options={[
                    { label: "Todos", value: "all" },
                    { label: "Activo", value: "enabled" },
                    { label: "No activo", value: "disabled" },
                  ]}
                  onChange={(value) => setTwoFactorFilter(value as "all" | "enabled" | "disabled")}
                />
              </div>
              <Button className="justify-center" variant="primary" onClick={openCreateForm}>
                <MaterialIcon className="text-base">person_add</MaterialIcon>
                Nuevo usuario
              </Button>
            </div>
          </Card>

          <Table>
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
              <tr>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Rol</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">2FA</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-center text-sm text-slate-500" colSpan={6}>
                    No hay usuarios que coincidan con los filtros.
                  </td>
                </tr>
              ) : (
                usersPagination.paginatedItems.map((user) => (
                  <tr key={user.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-950">{user.name}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{roleLabel(user.role)}</td>
                    <td className="px-4 py-3 text-slate-500">{user.clientId ? clientById.get(user.clientId)?.name ?? user.clientId : "Unitek"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={user.twoFactorEnabled ? "success" : "neutral"}>{user.twoFactorEnabled ? "Activo" : "No activo"}</StatusBadge>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={user.isActive ? "success" : "danger"}>{user.isActive ? "Activo" : "Inactivo"}</StatusBadge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button onClick={() => openPasswordForm(user)}>
                          <MaterialIcon className="text-base">key</MaterialIcon>
                          Password
                        </Button>
                        <Button onClick={() => openEditForm(user)}>
                          <MaterialIcon className="text-base">edit</MaterialIcon>
                          Editar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination
            page={usersPagination.page}
            pageSize={usersPagination.pageSize}
            totalItems={usersPagination.totalItems}
            totalPages={usersPagination.totalPages}
            itemLabel="usuarios"
            onPageChange={usersPagination.setPage}
          />
        </section>
      )}
    </section>
  );
}
