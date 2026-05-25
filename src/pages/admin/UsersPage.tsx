import { AdminEmptyAction } from "../../components/admin/adminShared";

export default function UsersPage() {
  return (
    <section className="grid gap-5 md:grid-cols-3">
      <AdminEmptyAction icon="manage_accounts" title="Usuarios y roles" description="Admin Unitek, soporte, cliente administrador y visor." />
      <AdminEmptyAction icon="admin_panel_settings" title="Permisos" description="Aqui se definiran permisos por modulo, cliente, sede y pantalla." />
      <AdminEmptyAction icon="history" title="Auditoria" description="Registro de accesos, publicaciones y cambios criticos." />
    </section>
  );
}
