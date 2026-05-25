import { AdminEmptyAction } from "../../components/admin/adminShared";

export default function ClientContentPage() {
  return (
    <section className="grid gap-5 md:grid-cols-3">
      <AdminEmptyAction icon="perm_media" title="Biblioteca de contenido" description="Aqui el cliente cargara imagenes, videos y piezas aprobadas." />
      <AdminEmptyAction icon="approval" title="Aprobaciones" description="Flujo pendiente para validar contenido antes de publicar." />
      <AdminEmptyAction icon="folder_managed" title="Carpetas por sede" description="Contenido organizado por local, campana y pantalla." />
    </section>
  );
}
