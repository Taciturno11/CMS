import { FormEvent, useEffect, useMemo, useState } from "react";
import type { AuthUserRole } from "../../api/auth.api";
import { MaterialIcon, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Select from "../../components/ui/Select";
import Table from "../../components/ui/Table";
import { listClients, type Client } from "../../features/clients/clientApi";
import { createUser, listUsers, updateUser, updateUserPassword, type ManagedUser } from "../../features/users/userApi";

type UserFormState = {
  name: string;
  email: string;
  password: string;
  role: AuthUserRole;
  clientId: string;
  isActive: boolean;
};

const emptyForm: UserFormState = {
  name: "",
  email: "",
  password: "",
  role: "usuario_cliente",
  clientId: "",
  isActive: true,
};

function friendlyError(error: unknown) {
  return error instanceof Error && error.message ? error.message : "No se pudo completar la accion.";
}

function roleLabel(role: AuthUserRole) {
  return role === "admin_unitek" ? "Admin Unitek" : "Usuario cliente";
}

export default function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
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

  const clientById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const totals = useMemo(() => {
    const active = users.filter((user) => user.isActive).length;
    const admins = users.filter((user) => user.role === "admin_unitek").length;
    return { total: users.length, active, admins, clientUsers: users.length - admins };
  }, [users]);

  async function refreshData() {
    setIsLoading(true);
    setError("");

    try {
      const [nextUsers, nextClients] = await Promise.all([listUsers(), listClients()]);
      setUsers(nextUsers);
      setClients(nextClients);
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
    if (form.role === "usuario_cliente" && !form.clientId) {
      setError("Cliente es obligatorio para usuario_cliente.");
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
        <Card>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Total</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700 shadow-sm">
              <MaterialIcon>manage_accounts</MaterialIcon>
            </span>
            <p className="text-3xl font-semibold text-slate-950">{totals.total}</p>
          </div>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Activos</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm">
              <MaterialIcon>how_to_reg</MaterialIcon>
            </span>
            <p className="text-3xl font-semibold text-emerald-700">{totals.active}</p>
          </div>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Admins</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 shadow-sm">
              <MaterialIcon>admin_panel_settings</MaterialIcon>
            </span>
            <p className="text-3xl font-semibold text-blue-700">{totals.admins}</p>
          </div>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Clientes</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-slate-300 bg-slate-100 text-slate-600 shadow-sm">
              <MaterialIcon>person</MaterialIcon>
            </span>
            <p className="text-3xl font-semibold text-slate-600">{totals.clientUsers}</p>
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button variant="primary" onClick={openCreateForm}>
          <MaterialIcon className="text-base">person_add</MaterialIcon>
          Nuevo usuario
        </Button>
      </div>

      {feedback ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{feedback}</div> : null}
      {error ? <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div> : null}

      {isFormOpen ? (
        <Modal
          title={editingUser ? "Editar usuario" : "Crear usuario"}
          description="Configura acceso, rol y cliente asociado."
          maxWidth="max-w-4xl"
          onClose={() => setIsFormOpen(false)}
        >
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Nombre</span>
                <Input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Gerente Pollos Norte" />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Email</span>
                <Input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} placeholder="usuario@empresa.com" />
              </label>
              {!editingUser ? (
                <label className="grid gap-2">
                  <span className="text-sm font-medium text-slate-700">Password inicial</span>
                  <Input type="password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} placeholder="PasswordInicial" />
                </label>
              ) : null}
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Rol</span>
                <Select
                  value={form.role}
                  options={[
                    { label: "admin_unitek", value: "admin_unitek" },
                    { label: "usuario_cliente", value: "usuario_cliente" },
                  ]}
                  onChange={(value) => updateRole(value as AuthUserRole)}
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Cliente</span>
                <Select
                  disabled={form.role === "admin_unitek"}
                  value={form.role === "admin_unitek" ? "" : form.clientId}
                  options={[{ label: "Seleccionar cliente", value: "" }, ...clients.map((client) => ({ label: client.name, value: client.id }))]}
                  onChange={(value) => setForm((current) => ({ ...current, clientId: value }))}
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-slate-700">Estado</span>
                <Select
                  value={form.isActive ? "active" : "inactive"}
                  options={[
                    { label: "Activo", value: "active" },
                    { label: "Inactivo", value: "inactive" },
                  ]}
                  onChange={(value) => setForm((current) => ({ ...current, isActive: value === "active" }))}
                />
              </label>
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
            <label className="grid max-w-lg gap-2">
              <span className="text-sm font-medium text-slate-700">Nueva Contraseña</span>
              <Input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="nueva contraseña" />
            </label>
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
            {users.map((user) => (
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
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}
