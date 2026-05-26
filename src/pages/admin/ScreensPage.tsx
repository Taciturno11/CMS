import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import type { DeviceState } from "../../features/devices/types";
import { listDetectedScreens, type DeviceScreensGroup } from "../../features/screens/screenApi";

type ScreenStateFilter = "all" | DeviceState;

const stateLabels: Record<DeviceState, string> = {
  provisioning: "Pendiente",
  identify_screens: "Detectando",
  ready: "Listo",
};

const stateTones: Record<DeviceState, "neutral" | "success" | "warning" | "dark"> = {
  provisioning: "warning",
  identify_screens: "neutral",
  ready: "success",
};

function formatDate(value: string | null) {
  if (!value) return "Sin registro";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function EmptyTable({ children }: { children: string }) {
  return (
    <tr>
      <td className="px-5 py-10 text-center text-sm text-slate-500" colSpan={8}>
        {children}
      </td>
    </tr>
  );
}

export default function ScreensPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedDeviceId = searchParams.get("deviceId") || "all";
  const [groups, setGroups] = useState<DeviceScreensGroup[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("all");
  const [selectedLocationId, setSelectedLocationId] = useState("all");
  const [selectedState, setSelectedState] = useState<ScreenStateFilter>("all");
  const [screenSearch, setScreenSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setIsLoading(true);
    setError("");
    try {
      setGroups(await listDetectedScreens());
    } catch {
      setError("No se pudieron cargar las pantallas detectadas.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const clientOptions = useMemo(() => {
    const clients = new Map<string, string>();
    for (const group of groups) {
      if (group.clientId) clients.set(group.clientId, group.clientName || group.clientId);
    }
    return [{ value: "all", label: "Todos los clientes" }, ...Array.from(clients, ([value, label]) => ({ value, label }))];
  }, [groups]);

  const locationOptions = useMemo(() => {
    const locations = new Map<string, string>();
    for (const group of groups) {
      if (selectedClientId !== "all" && group.clientId !== selectedClientId) continue;
      if (group.locationId) locations.set(group.locationId, group.locationName || group.locationId);
    }
    return [{ value: "all", label: "Todas las sedes" }, ...Array.from(locations, ([value, label]) => ({ value, label }))];
  }, [groups, selectedClientId]);

  useEffect(() => {
    if (selectedLocationId === "all") return;
    if (!locationOptions.some((option) => option.value === selectedLocationId)) {
      setSelectedLocationId("all");
    }
  }, [locationOptions, selectedLocationId]);

  const filteredGroups = useMemo(() => {
    const normalizedSearch = screenSearch.trim().toLowerCase();
    return groups.filter((group) => {
      if (selectedDeviceId !== "all" && group.deviceId !== selectedDeviceId) return false;
      if (selectedClientId !== "all" && group.clientId !== selectedClientId) return false;
      if (selectedLocationId !== "all" && group.locationId !== selectedLocationId) return false;
      if (selectedState !== "all" && group.deviceState !== selectedState) return false;
      if (!normalizedSearch) return true;

      return [
        group.clientName,
        group.locationName,
        group.deviceName,
        group.deviceId,
        ...group.screens.flatMap((screen) => [screen.output, screen.resolution]),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedSearch));
    });
  }, [groups, screenSearch, selectedClientId, selectedDeviceId, selectedLocationId, selectedState]);

  const selectedDevice = useMemo(() => {
    if (selectedDeviceId === "all") return null;
    return groups.find((group) => group.deviceId === selectedDeviceId) || null;
  }, [groups, selectedDeviceId]);

  const totals = useMemo(() => {
    const ready = filteredGroups.filter((group) => group.deviceState === "ready").length;
    const identifying = filteredGroups.filter((group) => group.deviceState === "identify_screens").length;
    const screensDetected = filteredGroups.reduce((sum, group) => sum + group.screenCount, 0);
    const withoutScreens = filteredGroups.filter((group) => group.screenCount === 0).length;
    return {
      agents: filteredGroups.length,
      ready,
      identifying,
      screensDetected,
      withoutScreens,
    };
  }, [filteredGroups]);

  const screensByClient = useMemo(() => {
    const byClient = new Map<string, number>();
    for (const group of filteredGroups) {
      const label = group.clientName || "Sin cliente";
      byClient.set(label, (byClient.get(label) ?? 0) + group.screenCount);
    }
    return Array.from(byClient, ([name, screens]) => ({ name, screens }));
  }, [filteredGroups]);

  return (
    <section className="grid gap-5">
      {error ? <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p> : null}
      {isLoading ? <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-500 shadow-sm">Cargando pantallas detectadas...</p> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <StatsCard label="Agentes registrados" value={totals.agents} supporting="Con o sin pantallas" icon="deployed_code" tone="blue" />
        <StatsCard label="Agentes listos" value={totals.ready} supporting="Estado ready" icon="task_alt" tone="emerald" />
        <StatsCard label="Detectando" value={totals.identifying} supporting="Esperando reporte HDMI" icon="settings_input_hdmi" tone="sky" />
        <StatsCard label="Pantallas detectadas" value={totals.screensDetected} supporting="Salidas HDMI reportadas" icon="connected_tv" tone="blue" />
        <StatsCard label="Sin pantallas" value={totals.withoutScreens} supporting="Pendiente de reporte" icon="tv_off" tone="amber" />
      </div>

      <Card>
        <div className="mb-4">
          <h2 className="text-lg font-semibold tracking-tight text-slate-950">Pantallas detectadas por agentes</h2>
          <p className="mt-1 text-sm text-slate-500">
            Estas pantallas corresponden a salidas HDMI detectadas automaticamente por cada agente. Flujo: Cliente - Sede - Agente - HDMI.
          </p>
        </div>
        {selectedDeviceId !== "all" ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-blue-700">Filtro por agente</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-700">{selectedDevice?.deviceName || selectedDeviceId}</p>
            </div>
            <Button onClick={() => navigate("/admin/screens")}>Ver todas</Button>
          </div>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_220px_auto] xl:items-end">
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Buscar</span>
            <Input placeholder="Cliente, sede, agente o HDMI" value={screenSearch} onChange={(event) => setScreenSearch(event.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Cliente</span>
            <Select
              value={selectedClientId}
              options={clientOptions}
              onChange={(value) => {
                setSelectedClientId(value);
                setSelectedLocationId("all");
              }}
            />
          </div>
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Sede</span>
            <Select value={selectedLocationId} options={locationOptions} onChange={setSelectedLocationId} />
          </div>
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Estado del agente</span>
            <Select
              value={selectedState}
              options={[
                { value: "all", label: "Todos los estados" },
                { value: "provisioning", label: "Pendiente" },
                { value: "identify_screens", label: "Detectando" },
                { value: "ready", label: "Listo" },
              ]}
              onChange={(value) => setSelectedState(value as ScreenStateFilter)}
            />
          </div>
          <Button className="justify-center" onClick={() => void refresh()}>
            <MaterialIcon className="text-base">refresh</MaterialIcon>
            Actualizar
          </Button>
        </div>
      </Card>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Pantallas detectadas</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Relacion Cliente - Sede - Agente - HDMI</h2>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Cliente</th>
                  <th className="px-5 py-3 font-semibold">Sede</th>
                  <th className="px-5 py-3 font-semibold">Agente</th>
                  <th className="px-5 py-3 font-semibold">Estado</th>
                  <th className="px-5 py-3 font-semibold">Pantallas</th>
                  <th className="px-5 py-3 font-semibold">Ultimo heartbeat</th>
                  <th className="px-5 py-3 font-semibold">Detectadas</th>
                  <th className="px-5 py-3 font-semibold">Accion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!isLoading && filteredGroups.length === 0 ? (
                  <EmptyTable>{groups.length === 0 ? "Aun no hay agentes registrados." : "No hay agentes para los filtros seleccionados."}</EmptyTable>
                ) : (
                  filteredGroups.map((group) => (
                    <tr key={group.deviceId} className="hover:bg-sky-50/50">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">{group.clientName || "Sin cliente asignado"}</p>
                        {group.clientId ? <p className="mt-1 text-xs text-slate-500">{group.clientId}</p> : null}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{group.locationName || "Sin sede asignada"}</p>
                        {group.locationId ? <p className="mt-1 text-xs text-slate-500">{group.locationId}</p> : null}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">{group.deviceName}</p>
                        <p className="mt-1 break-all font-mono text-xs text-slate-500">{group.deviceId}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge tone={stateTones[group.deviceState]}>{stateLabels[group.deviceState]}</StatusBadge>
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold text-slate-900">{group.screenCount}</td>
                      <td className="px-5 py-4 text-sm text-slate-500">{formatDate(group.lastSeenAt)}</td>
                      <td className="px-5 py-4">
                        {group.screens.length ? (
                          <div className="flex max-w-[260px] flex-wrap gap-1.5">
                            {group.screens.map((screen) => (
                              <span key={screen.id} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                                {screen.output} {screen.resolution}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-slate-500">Sin pantallas detectadas</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <button
                          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                          type="button"
                          title={`Gestionar contenido de ${group.deviceName}`}
                          onClick={() => navigate(`/admin/screens/device/${encodeURIComponent(group.deviceId)}`)}
                        >
                          <MaterialIcon className="text-base">tv</MaterialIcon>
                          Gestionar contenido
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <ChartCard title="Pantallas por cliente" description="Distribucion real de pantallas HDMI detectadas.">
          {screensByClient.some((item) => item.screens > 0) ? (
            <ResponsiveContainer width="100%" height="100%" debounce={180}>
              <BarChart data={screensByClient}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip />
                <Bar dataKey="screens" fill="#38bdf8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-full place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-center">
              <div>
                <MaterialIcon className="text-3xl text-slate-400">connected_tv</MaterialIcon>
                <p className="mt-2 text-sm font-semibold text-slate-700">Aun no hay pantallas detectadas.</p>
              </div>
            </div>
          )}
        </ChartCard>
      </section>
    </section>
  );
}
