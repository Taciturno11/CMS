import { useEffect, useState } from "react";
import { Activity, BadgeCheck, CalendarClock, KeyRound, Mail, MapPin, ShieldCheck, UserRound } from "lucide-react";
import Card from "../components/ui/Card";
import type { AuthSessionUser } from "../hooks/useAuthSession";
import { getMyClient } from "../features/clients/clientApi";

type ProfilePageProps = {
  user: AuthSessionUser;
};

export default function ProfilePage({ user }: ProfilePageProps) {
  const [clientName, setClientName] = useState<string | null>(null);

  useEffect(() => {
    if ((user.role === "usuario_cliente" || user.role === "operador_eventos") && user.clientId) {
      getMyClient().then((client) => setClientName(client.name)).catch(() => undefined);
    }
  }, [user.role, user.clientId]);

  const profile = user.role === "usuario_cliente" || user.role === "operador_eventos" ? {
    name: user.name,
    roleLabel: user.role === "operador_eventos" ? "Operador de eventos" : "Usuario cliente",
    email: user.email,
    location: clientName ? `Cliente: ${clientName}` : user.clientId ? "Cliente asociado" : "Sin cliente asignado",
    accent: "#2C7A62",
    badge: "Cuenta cliente",
    scope: user.role === "operador_eventos" ? "Eventos temporales HB en sedes asignadas." : "Portal de sedes, pantallas, contenido y soporte asignado.",
    sessionStatus: "Sesion real activa",
    securityText: "Tu acceso ya depende del backend del CMS y de un JWT valido.",
  } : {
    name: user.name,
    roleLabel: "Administrador Unitek",
    email: user.email,
    location: "Operaciones Unitek",
    accent: "#00607A",
    badge: "Control total CMS",
    scope: "Clientes, sedes, agentes, contenido y monitoreo.",
    sessionStatus: "Sesion real activa",
    securityText: "Tu acceso ya depende del backend del CMS y de un JWT valido.",
  };
  const initials = profile.name
    .split(" ")
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 px-0 sm:px-2">
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="relative bg-[#F2F7F8] px-5 py-8 text-center sm:px-7">
          <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: profile.accent }} />
          <div className="mx-auto grid max-w-2xl justify-items-center gap-4">
            <div className="grid h-24 w-24 place-items-center rounded-full border-4 border-white text-3xl font-black text-white shadow-lg" style={{ background: profile.accent }}>
              {initials}
            </div>
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600 shadow-sm">
                <BadgeCheck className="h-3.5 w-3.5" style={{ color: profile.accent }} />
                {profile.badge}
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-slate-950">{profile.name}</h2>
              <p className="mt-2 text-sm font-medium text-slate-600">{profile.scope}</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-white px-4 py-2 text-sm font-bold text-emerald-700 shadow-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Cuenta activa
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <Card>
          <h3 className="text-base font-bold text-slate-950">Informacion del perfil</h3>
          <div className="mt-4 grid gap-3">
            {[
              { icon: UserRound, label: "Nombre", value: profile.name },
              { icon: ShieldCheck, label: "Rol", value: profile.roleLabel },
              { icon: Mail, label: "Correo", value: profile.email },
              { icon: MapPin, label: "Ambito", value: profile.location },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-white text-slate-600 shadow-sm">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">{item.label}</p>
                    <p className="mt-0.5 truncate text-sm font-bold text-slate-850">{item.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-bold text-slate-950">Sesion y seguridad</h3>
          <div className="mt-4 grid gap-3">
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <Activity className="h-4 w-4" />
                {profile.sessionStatus}
              </div>
              <p className="mt-1 text-sm text-emerald-700">{profile.securityText}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <KeyRound className="h-4 w-4 text-slate-500" />
                Tipo de autenticacion
              </div>
              <p className="mt-1 text-sm text-slate-500">Sesion backend con password hasheado y token JWT.</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <CalendarClock className="h-4 w-4 text-slate-500" />
                Siguiente fase
              </div>
              <p className="mt-1 text-sm text-slate-500">Agregar permisos por tenant y proteger rutas admin con middleware auth.</p>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
