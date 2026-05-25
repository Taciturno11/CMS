import { AdminEmptyAction } from "../../components/admin/adminShared";

export default function ClientSupportPage() {
  return (
    <section className="grid gap-5 md:grid-cols-3">
      <AdminEmptyAction icon="support_agent" title="Soporte" description="Tickets abiertos, SLA y comunicacion con soporte Unitek." />
      <AdminEmptyAction icon="warning" title="Incidencias" description="Pantallas offline, player sin contenido o alertas operativas." />
      <AdminEmptyAction icon="history" title="Historial" description="Cambios y publicaciones realizadas por la cuenta." />
    </section>
  );
}
