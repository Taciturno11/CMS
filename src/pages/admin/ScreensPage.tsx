import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import type { DeviceState } from "../../features/devices/types";
import { listDetectedScreens, type DeviceScreensGroup } from "../../features/screens/screenApi";
import { usePagination } from "../../hooks/usePagination";

type ScreenStateFilter = "all" | DeviceState;
type ScreenDetectionFilter = "all" | "detected" | "missing";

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

function getScreenStateLabel(state: DeviceState, screenCount: number) {
  if (state === "provisioning") return "Pendiente";
  if (state === "identify_screens" && screenCount > 0) return "Pantallas detectadas";
  if (state === "identify_screens") return "Detectando pantallas";
  if (state === "ready" && screenCount === 0) return "Inconsistencia";
  return "Listo";
}

function getScreenStateTone(state: DeviceState, screenCount: number) {
  if (state === "ready" && screenCount === 0) return "warning";
  return stateTones[state];
}

function getDetectionBadge(screen: { isDetected?: boolean; missingSince?: string | null }) {
  if (screen.isDetected === false) {
    return {
      label: "No detectada recientemente",
      className: "border-amber-200 bg-amber-50 text-amber-800",
      title: "El Agent no reporto esta salida en el ultimo capabilities.",
    };
  }

  return {
    label: "Detectada",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    title: "Salida reportada por el Agent.",
  };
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
  const [selectedDetectionState, setSelectedDetectionState] = useState<ScreenDetectionFilter>("all");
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
      if (selectedDetectionState === "detected" && !group.screens.some((screen) => screen.isDetected !== false)) return false;
      if (selectedDetectionState === "missing" && !group.screens.some((screen) => screen.isDetected === false)) return false;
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
  }, [groups, screenSearch, selectedClientId, selectedDetectionState, selectedDeviceId, selectedLocationId, selectedState]);
  const screensPagination = usePagination(filteredGroups, [
    screenSearch,
    selectedClientId,
    selectedDetectionState,
    selectedDeviceId,
    selectedLocationId,
    selectedState,
  ]);

  const selectedDevice = useMemo(() => {
    if (selectedDeviceId === "all") return null;
    return groups.find((group) => group.deviceId === selectedDeviceId) || null;
  }, [groups, selectedDeviceId]);

  const totals = useMemo(() => {
    const ready = filteredGroups.filter((group) => group.deviceState === "ready").length;
    const identifying = filteredGroups.filter((group) => group.deviceState === "identify_screens").length;
    const screensDetected = filteredGroups.reduce((sum, group) => sum + (group.detectedScreenCount ?? group.screens.filter((screen) => screen.isDetected !== false).length), 0);
    const screensMissing = filteredGroups.reduce((sum, group) => sum + group.screens.filter((screen) => screen.isDetected === false).length, 0);
    const withoutScreens = filteredGroups.filter((group) => (group.detectedScreenCount ?? 0) === 0).length;
    return {
      agents: filteredGroups.length,
      ready,
      identifying,
      screensDetected,
      screensMissing,
      withoutScreens,
    };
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
        <StatsCard label="No detectadas" value={totals.screensMissing} supporting="No vinieron en capabilities" icon="tv_off" tone="amber" />
      </div>

      <Card>
        {selectedDeviceId !== "all" ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-blue-700">Filtro por agente</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-700">{selectedDevice?.deviceName || selectedDeviceId}</p>
            </div>
            <Button onClick={() => navigate("/admin/screens")}>Ver todas</Button>
          </div>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_220px_220px_auto] xl:items-end">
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
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Estado pantalla</span>
            <Select
              value={selectedDetectionState}
              options={[
                { value: "all", label: "Todas" },
                { value: "detected", label: "Detectadas" },
                { value: "missing", label: "No detectadas" },
              ]}
              onChange={(value) => setSelectedDetectionState(value as ScreenDetectionFilter)}
            />
          </div>
          <Button className="justify-center" onClick={() => void refresh()}>
            <MaterialIcon className="text-base">refresh</MaterialIcon>
            Actualizar
          </Button>
        </div>
      </Card>

      <section className="grid gap-5">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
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
                  screensPagination.paginatedItems.map((group) => (
                    <tr key={group.deviceId} className="hover:bg-sky-50/50">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">{group.clientName || "Sin cliente asignado"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{group.locationName || "Sin sede asignada"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">{group.deviceName}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge tone={getScreenStateTone(group.deviceState, group.detectedScreenCount ?? group.screenCount)}>{getScreenStateLabel(group.deviceState, group.detectedScreenCount ?? group.screenCount)}</StatusBadge>
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold text-slate-900">
                        <div className="grid gap-1">
                          <span>{group.detectedScreenCount ?? group.screens.filter((screen) => screen.isDetected !== false).length} detectadas</span>
                          {group.screens.some((screen) => screen.isDetected === false) ? (
                            <span className="text-xs font-bold text-amber-700">{group.screens.filter((screen) => screen.isDetected === false).length} no detectadas</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-500">{formatDate(group.lastSeenAt)}</td>
                      <td className="px-5 py-4">
                        {group.screens.length ? (
                          <div className="flex max-w-[260px] flex-wrap gap-1.5">
                            {group.screens.map((screen) => {
                              const badge = getDetectionBadge(screen);
                              return (
                                <span key={screen.id} className={`rounded-md border px-2 py-1 text-xs font-semibold ${badge.className}`} title={`${badge.title} Ultimo reporte: ${formatDate(screen.lastReportedAt)}`}>
                                  {screen.output} {screen.resolution} · {badge.label}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-sm font-semibold text-amber-700">Esperando reporte HDMI</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {group.deviceState === "ready" && (group.detectedScreenCount ?? 0) > 0 ? (
                          <button
                            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                            type="button"
                            title={`Gestionar contenido de ${group.deviceName}`}
                            onClick={() => navigate(`/admin/screens/device/${encodeURIComponent(group.deviceId)}?from=screens`)}
                          >
                            <MaterialIcon className="text-base">tv</MaterialIcon>
                            Gestionar contenido
                          </button>
                        ) : (
                          <button
                            className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:text-blue-700"
                            type="button"
                            title={`Revisar pantallas de ${group.deviceName}`}
                            onClick={() => navigate(`/admin/screens?deviceId=${encodeURIComponent(group.deviceId)}`)}
                          >
                            <MaterialIcon className="text-base">settings_input_hdmi</MaterialIcon>
                            Revisar pantallas
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        <Pagination
          page={screensPagination.page}
          pageSize={screensPagination.pageSize}
          totalItems={screensPagination.totalItems}
          totalPages={screensPagination.totalPages}
          itemLabel="agentes"
          onPageChange={screensPagination.setPage}
        />

      </section>
    </section>
  );
}
