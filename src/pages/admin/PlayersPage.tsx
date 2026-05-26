import { useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, Copy, Eye, Link2, MapPin, Monitor, PencilLine, RotateCcw, Trash2, Tv } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import { listClients, type Client } from "../../features/clients/clientApi";
import { activateDeviceWithDetails, deleteDevice, getDevice, listDevices, updateDeviceDetails, updateDeviceState } from "../../features/devices/deviceApi";
import type { Device, DeviceDetail, DeviceState } from "../../features/devices/types";
import { listLocations, type Location } from "../../features/locations/locationApi";

type AgentFilter = "all" | DeviceState | "online" | "offline";

const stateLabels: Record<DeviceState, string> = {
  provisioning: "Pendiente de activación",
  identify_screens: "Detectando pantallas",
  ready: "Listo",
};

const stateTones: Record<DeviceState, "neutral" | "success" | "warning" | "dark"> = {
  provisioning: "warning",
  identify_screens: "neutral",
  ready: "success",
};

const stateCardStyles: Record<DeviceState, string> = {
  provisioning: "hover:border-amber-300",
  identify_screens: "hover:border-sky-300",
  ready: "hover:border-emerald-300",
};

const selectedStateCardStyles: Record<DeviceState, string> = {
  provisioning: "border-amber-300 ring-4 ring-amber-500/15",
  identify_screens: "border-sky-300 ring-4 ring-sky-500/15",
  ready: "border-emerald-300 ring-4 ring-emerald-500/15",
};

const statePriority: Record<DeviceState, number> = {
  provisioning: 1,
  identify_screens: 2,
  ready: 3,
};

function formatDate(value: string | null) {
  if (!value) return "Sin registro";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function isOnline(lastSeenAt: string | null) {
  if (!lastSeenAt) return false;
  return Date.now() - new Date(lastSeenAt).getTime() < 2 * 60 * 1000;
}

function AgentActionButton({
  children,
  icon: Icon,
  onClick,
  variant = "secondary",
}: {
  children: string;
  icon: LucideIcon;
  onClick: () => void;
  variant?: "primary" | "secondary";
}) {
  const styles =
    variant === "primary"
      ? "bg-[#00607A] text-white hover:bg-[#004d63]"
      : "bg-[#DCE7E9] text-[#2C4C54] hover:bg-[#c9dadd]";

  return (
    <button className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-bold transition ${styles}`} type="button" onClick={onClick}>
      <Icon className="h-4 w-4" />
      {children}
    </button>
  );
}

export default function PlayersPage() {
  const navigate = useNavigate();
  const [devices, setDevices] = useState<Device[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [selectedDevice, setSelectedDevice] = useState<DeviceDetail | null>(null);
  const [enrollmentCode, setEnrollmentCode] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [businessModel, setBusinessModel] = useState("menu_digital");
  const [mode, setMode] = useState("individual");
  const [agentName, setAgentName] = useState("");
  const [activeFilter, setActiveFilter] = useState<AgentFilter>("all");
  const [agentSearch, setAgentSearch] = useState("");
  const [selectedFilterClientId, setSelectedFilterClientId] = useState("all");
  const [selectedFilterLocationId, setSelectedFilterLocationId] = useState("all");
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [deviceToDelete, setDeviceToDelete] = useState<Device | null>(null);
  const [editingDeviceId, setEditingDeviceId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const totals = useMemo(() => {
    const provisioning = devices.filter((device) => device.state === "provisioning").length;
    const identifyScreens = devices.filter((device) => device.state === "identify_screens").length;
    const ready = devices.filter((device) => device.state === "ready").length;
    const online = devices.filter((device) => isOnline(device.last_seen_at)).length;
    const offline = devices.length - online;
    return { provisioning, identifyScreens, ready, online, offline };
  }, [devices]);

  const filterOptions = useMemo(
    () => [
      { id: "all" as const, label: "Todos", count: devices.length },
      { id: "provisioning" as const, label: "Pendientes", count: totals.provisioning },
      { id: "identify_screens" as const, label: "Detectando", count: totals.identifyScreens },
      { id: "ready" as const, label: "Listos", count: totals.ready },
      { id: "online" as const, label: "Online", count: totals.online },
      { id: "offline" as const, label: "Offline", count: totals.offline },
    ],
    [devices.length, totals.identifyScreens, totals.offline, totals.online, totals.provisioning, totals.ready],
  );

  const clientById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const locationById = useMemo(() => new Map(locations.map((location) => [location.id, location])), [locations]);

  const visibleDevices = useMemo(() => {
    const normalizedSearch = agentSearch.trim().toLowerCase();
    return devices
      .filter((device) => {
        if (activeFilter === "all") return true;
        if (activeFilter === "online") return isOnline(device.last_seen_at);
        if (activeFilter === "offline") return !isOnline(device.last_seen_at);
        return device.state === activeFilter;
      })
      .filter((device) => {
        if (selectedFilterClientId !== "all" && device.client_id !== selectedFilterClientId) return false;
        if (selectedFilterLocationId !== "all" && device.location_id !== selectedFilterLocationId) return false;
        if (!normalizedSearch) return true;

        const clientName = device.client_id ? clientById.get(device.client_id)?.name || "" : "";
        const locationName = device.location_id ? locationById.get(device.location_id)?.name || "" : "";
        return [device.enrollment_code, device.device_id, device.player_id, clientName, locationName]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(normalizedSearch));
      })
      .sort((first, second) => {
        const priorityDiff = statePriority[first.state] - statePriority[second.state];
        if (priorityDiff !== 0) return priorityDiff;

        const firstOnline = isOnline(first.last_seen_at);
        const secondOnline = isOnline(second.last_seen_at);
        if (firstOnline !== secondOnline) return firstOnline ? 1 : -1;

        return new Date(second.updated_at).getTime() - new Date(first.updated_at).getTime();
      });
  }, [activeFilter, agentSearch, clientById, devices, locationById, selectedFilterClientId, selectedFilterLocationId]);

  const selectedClientLocations = useMemo(() => locations.filter((location) => location.clientId === selectedClientId), [locations, selectedClientId]);
  const clientOptions = useMemo(() => clients.map((client) => ({ value: client.id, label: client.name })), [clients]);
  const locationOptions = useMemo(() => selectedClientLocations.map((location) => ({ value: location.id, label: location.name })), [selectedClientLocations]);
  const filterClientOptions = useMemo(() => [{ value: "all", label: "Todos los clientes" }, ...clientOptions], [clientOptions]);
  const filterLocationOptions = useMemo(() => {
    const scopedLocations = selectedFilterClientId === "all" ? locations : locations.filter((location) => location.clientId === selectedFilterClientId);
    return [{ value: "all", label: "Todas las sedes" }, ...scopedLocations.map((location) => ({ value: location.id, label: location.name }))];
  }, [locations, selectedFilterClientId]);
  const catalogsReady = clients.length > 0 && selectedClientLocations.length > 0;
  const businessModelOptions = [
    { value: "menu_digital", label: "Menu digital" },
    { value: "tv_publicidad", label: "TV + publicidad" },
  ];
  const modeOptions =
    businessModel === "menu_digital"
      ? [
          { value: "individual", label: "Individual" },
          { value: "videowall", label: "Videowall" },
        ]
      : [{ value: "tv_live", label: "TV live" }];

  async function refreshDevices(nextSelectedId = selectedDeviceId) {
    setIsLoading(true);
    const nextDevices = await listDevices();
    setDevices(nextDevices);

    const fallbackId = nextDevices[0]?.device_id || "";
    const deviceId = nextSelectedId || fallbackId;
    setSelectedDeviceId(deviceId);

    if (deviceId) {
      setSelectedDevice(await getDevice(deviceId));
    } else {
      setSelectedDevice(null);
    }

    setIsLoading(false);
  }

  async function refreshCatalogs() {
    setIsCatalogLoading(true);
    setCatalogError("");
    try {
      const [nextClients, nextLocations] = await Promise.all([listClients(), listLocations()]);
      setClients(nextClients);
      setLocations(nextLocations);
      setSelectedClientId((current) => current || nextClients[0]?.id || "");
    } catch {
      setCatalogError("No se pudieron cargar clientes y sedes reales.");
    } finally {
      setIsCatalogLoading(false);
    }
  }

  useEffect(() => {
    void refreshDevices();
    void refreshCatalogs();
  }, []);

  useEffect(() => {
    setSelectedLocationId((current) => {
      if (current && selectedClientLocations.some((location) => location.id === current)) return current;
      return selectedClientLocations[0]?.id || "";
    });
  }, [selectedClientLocations]);

  useEffect(() => {
    if (selectedFilterLocationId === "all") return;
    if (!filterLocationOptions.some((option) => option.value === selectedFilterLocationId)) {
      setSelectedFilterLocationId("all");
    }
  }, [filterLocationOptions, selectedFilterLocationId]);

  async function selectDevice(deviceId: string) {
    setSelectedDeviceId(deviceId);
    setSelectedDevice(await getDevice(deviceId));
  }

  function openLinkDialog(device?: Device) {
    if (!clients.length) {
      setStatusMessage("Primero crea un cliente real.");
      return;
    }
    if (device?.enrollment_code) {
      setEnrollmentCode(device.enrollment_code);
    }
    setIsLinkDialogOpen(true);
  }

  function openEditDialog(device: Device) {
    const fallbackClientId = clients[0]?.id || "";
    const nextClientId = device.client_id && clientById.has(device.client_id) ? device.client_id : fallbackClientId;
    const nextClientLocations = locations.filter((location) => location.clientId === nextClientId);
    const nextLocationId =
      device.location_id && nextClientLocations.some((location) => location.id === device.location_id) ? device.location_id : nextClientLocations[0]?.id || "";
    const nextBusinessModel = device.business_model === "tv_publicidad" ? "tv_publicidad" : "menu_digital";
    const nextMode = nextBusinessModel === "tv_publicidad" ? "tv_live" : device.mode === "videowall" ? "videowall" : "individual";

    setEditingDeviceId(device.device_id);
    setSelectedClientId(nextClientId);
    setSelectedLocationId(nextLocationId);
    setBusinessModel(nextBusinessModel);
    setMode(nextMode);
    setIsEditDialogOpen(true);
  }

  async function handleActivate() {
    const code = enrollmentCode.trim();
    if (!code) {
      setStatusMessage("Ingresa un enrollment code.");
      return;
    }
    if (!selectedClientId || !selectedLocationId) {
      setStatusMessage("Selecciona un cliente y una sede reales.");
      return;
    }

    const activated = await activateDeviceWithDetails({
      enrollment_code: code,
      client_id: selectedClientId,
      location_id: selectedLocationId,
      business_model: businessModel,
      mode,
      name: agentName.trim() || undefined,
    });
    if (!activated) {
      setStatusMessage("No se pudo vincular. Revisa el codigo.");
      return;
    }

    setEnrollmentCode("");
    setAgentName("");
    setIsLinkDialogOpen(false);
    setStatusMessage("Agente vinculado. Esperando pantallas detectadas.");
    await refreshDevices(activated.device_id);
  }

  async function handleUpdateDetails() {
    if (!editingDeviceId) return;
    if (!selectedClientId || !selectedLocationId) {
      setStatusMessage("Selecciona un cliente y una sede reales.");
      return;
    }

    const updated = await updateDeviceDetails(editingDeviceId, {
      client_id: selectedClientId,
      location_id: selectedLocationId,
      business_model: businessModel,
      mode,
    });

    if (!updated) {
      setStatusMessage("No se pudo actualizar el detalle.");
      return;
    }

    setIsEditDialogOpen(false);
    setStatusMessage("Detalle del agente actualizado.");
    await refreshDevices(updated.device_id);
  }

  async function handleDeleteDevice() {
    if (!deviceToDelete) return;
    const deleted = await deleteDevice(deviceToDelete.device_id);
    if (!deleted) {
      setStatusMessage("No se pudo eliminar el agente.");
      return;
    }

    setStatusMessage("Agente eliminado.");
    if (selectedDeviceId === deviceToDelete.device_id) {
      setSelectedDeviceId("");
      setSelectedDevice(null);
    }
    setDeviceToDelete(null);
    await refreshDevices("");
  }

  return (
    <section className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          active={activeFilter === "provisioning"}
          label="Pendientes"
          value={totals.provisioning}
          supporting="Mostrando codigo"
          icon="qr_code_2"
          tone="amber"
          onClick={() => setActiveFilter("provisioning")}
        />
        <StatsCard
          active={activeFilter === "identify_screens"}
          label="Detectando"
          value={totals.identifyScreens}
          supporting="Esperando reporte"
          icon="settings_input_hdmi"
          tone="sky"
          onClick={() => setActiveFilter("identify_screens")}
        />
        <StatsCard
          active={activeFilter === "ready"}
          label="Listos"
          value={totals.ready}
          supporting="Con layout basico"
          icon="task_alt"
          tone="emerald"
          onClick={() => setActiveFilter("ready")}
        />
        <StatsCard
          active={activeFilter === "online"}
          label="Online"
          value={totals.online}
          supporting="Heartbeat reciente"
          icon="wifi"
          tone="blue"
          onClick={() => setActiveFilter("online")}
        />
      </div>

      <Card className="border-blue-100 bg-blue-50/60">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700">Flujo operativo</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950">Cliente → Sede → Agente → Pantallas → Contenido</h2>
            <p className="mt-1 max-w-4xl text-sm text-slate-600">
              Un agente es el software instalado en el Android Box. Reporta pantallas HDMI, recibe contenido asignado y mantiene actualizado su heartbeat.
            </p>
          </div>
          <Button onClick={() => navigate("/admin/screens")}>
            <MaterialIcon className="text-base">connected_tv</MaterialIcon>
            Ver pantallas detectadas
          </Button>
        </div>
      </Card>

      {statusMessage ? <p className="text-sm font-medium text-slate-600">{statusMessage}</p> : null}
      {catalogError ? <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{catalogError}</p> : null}

      {isLinkDialogOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
          <div className="w-full max-w-[560px] rounded-lg border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="font-semibold text-slate-950">Vincular agente</h3>
                <p className="mt-1 text-sm text-slate-500">Asocia el codigo visible del agent con cliente, sede y modo inicial.</p>
              </div>
              <button
                className="grid h-9 w-9 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                type="button"
                onClick={() => setIsLinkDialogOpen(false)}
                title="Cerrar"
              >
                <MaterialIcon className="text-lg">close</MaterialIcon>
              </button>
            </div>

            <div className="grid gap-3 px-5 py-4">
              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Codigo</span>
                <Input placeholder="BEBI-P6DJ" value={enrollmentCode} onChange={(event) => setEnrollmentCode(event.target.value.toUpperCase())} />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Cliente</span>
                  <Select
                    value={selectedClientId}
                    options={clientOptions}
                    placeholder={isCatalogLoading ? "Cargando clientes..." : "Seleccionar cliente"}
                    onChange={(value) => {
                      setSelectedClientId(value);
                      setSelectedLocationId(locations.find((location) => location.clientId === value)?.id || "");
                    }}
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Sede</span>
                  <Select
                    value={selectedLocationId}
                    options={locationOptions}
                    placeholder={selectedClientId ? "Seleccionar sede" : "Selecciona cliente"}
                    onChange={setSelectedLocationId}
                  />
                </label>
              </div>

              {!clients.length && !isCatalogLoading ? <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Sin clientes reales. Crea un cliente antes de vincular agentes.</p> : null}
              {clients.length > 0 && selectedClientLocations.length === 0 && !isCatalogLoading ? (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Cliente sin sedes. Crea una sede antes de vincular agentes.</p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modelo</span>
                  <Select
                    value={businessModel}
                    options={businessModelOptions}
                    onChange={(value) => {
                      setBusinessModel(value);
                      setMode(value === "tv_publicidad" ? "tv_live" : "individual");
                    }}
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modo</span>
                  <Select value={mode} options={modeOptions} onChange={setMode} />
                </label>
              </div>

              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Nombre interno</span>
                <Input placeholder="Agente comedor principal" value={agentName} onChange={(event) => setAgentName(event.target.value)} />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <Button onClick={() => setIsLinkDialogOpen(false)}>Cancelar</Button>
              <Button variant="primary" disabled={!catalogsReady || isCatalogLoading} onClick={handleActivate}>
                Vincular
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {isEditDialogOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
          <div className="w-full max-w-[520px] rounded-lg border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="font-semibold text-slate-950">Actualizar detalle</h3>
                <p className="mt-1 text-sm text-slate-500">Cambia cliente, sede, modelo y modo del agente.</p>
              </div>
              <button
                className="grid h-9 w-9 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                type="button"
                onClick={() => setIsEditDialogOpen(false)}
                title="Cerrar"
              >
                <MaterialIcon className="text-lg">close</MaterialIcon>
              </button>
            </div>

            <div className="grid gap-3 px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Cliente</span>
                  <Select
                    value={selectedClientId}
                    options={clientOptions}
                    placeholder={isCatalogLoading ? "Cargando clientes..." : "Seleccionar cliente"}
                    onChange={(value) => {
                      setSelectedClientId(value);
                      setSelectedLocationId(locations.find((location) => location.clientId === value)?.id || "");
                    }}
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Sede</span>
                  <Select
                    value={selectedLocationId}
                    options={locationOptions}
                    placeholder={selectedClientId ? "Seleccionar sede" : "Selecciona cliente"}
                    onChange={setSelectedLocationId}
                  />
                </label>
              </div>

              {!clients.length && !isCatalogLoading ? <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Sin clientes reales disponibles.</p> : null}
              {clients.length > 0 && selectedClientLocations.length === 0 && !isCatalogLoading ? (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Cliente sin sedes disponibles.</p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modelo</span>
                  <Select
                    value={businessModel}
                    options={businessModelOptions}
                    onChange={(value) => {
                      setBusinessModel(value);
                      setMode(value === "tv_publicidad" ? "tv_live" : "individual");
                    }}
                  />
                </label>

                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modo</span>
                  <Select value={mode} options={modeOptions} onChange={setMode} />
                </label>
              </div>

              <p className="rounded-md bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                Si cambias el modo, se limpiara la asignacion de contenido anterior para evitar una configuracion incompatible.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <Button onClick={() => setIsEditDialogOpen(false)}>Cancelar</Button>
              <Button variant="primary" disabled={!catalogsReady || isCatalogLoading} onClick={handleUpdateDetails}>
                Guardar cambios
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {deviceToDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
          <div className="w-full max-w-[460px] rounded-lg border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-950">Eliminar agente</h3>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  Se eliminara <span className="font-semibold text-slate-800">{deviceToDelete.enrollment_code || "Sin codigo"}</span> junto con sus pantallas detectadas, contenido asignado, heartbeats, eventos y configuracion local.
                </p>
              </div>
            </div>

            <div className="px-5 py-4">
              <p className="break-all rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">{deviceToDelete.device_id}</p>
              <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs font-semibold leading-5 text-red-700">
                Accion destructiva. Si solo quieres dejar de usar este agente, mas adelante conviene implementar archivado en vez de borrado fisico.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <Button onClick={() => setDeviceToDelete(null)}>Cancelar</Button>
              <Button variant="danger" onClick={() => void handleDeleteDevice()}>
                Eliminar agente
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <Card className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4">
          <div>
            <h3 className="font-semibold text-slate-950">Agentes registrados</h3>
            <p className="mt-1 max-w-3xl text-sm text-slate-500">
              Un agente es el software instalado en el Android Box que reporta pantallas y reproduce contenido.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => refreshDevices()}>
              <MaterialIcon className="text-base">refresh</MaterialIcon>
              Actualizar
            </Button>
            <Button variant="primary" disabled={isCatalogLoading || !clients.length} onClick={() => openLinkDialog()}>
              <MaterialIcon className="text-base">link</MaterialIcon>
              Vincular agente
            </Button>
          </div>
        </div>

        <div className="p-4">
          <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-3">
            <label className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Buscar</span>
              <Input placeholder="Nombre, codigo, cliente o sede" value={agentSearch} onChange={(event) => setAgentSearch(event.target.value)} />
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Cliente</span>
              <Select
                value={selectedFilterClientId}
                options={filterClientOptions}
                onChange={(value) => {
                  setSelectedFilterClientId(value);
                  setSelectedFilterLocationId("all");
                }}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Sede</span>
              <Select value={selectedFilterLocationId} options={filterLocationOptions} onChange={setSelectedFilterLocationId} />
            </label>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {filterOptions.map((option) => {
              const isActive = activeFilter === option.id;
              return (
                <button
                  key={option.id}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                    isActive ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
                  }`}
                  type="button"
                  onClick={() => setActiveFilter(option.id)}
                >
                  <span>{option.label}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${isActive ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{option.count}</span>
                </button>
              );
            })}
          </div>

          {isLoading ? (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Cargando agentes...</p>
          ) : devices.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
              <MaterialIcon className="text-4xl text-slate-400">deployed_code</MaterialIcon>
              <p className="mt-2 font-semibold text-slate-950">Sin agentes</p>
              <p className="mt-1 text-sm text-slate-500">Cuando Jamir ejecute el agent, aparecera aqui.</p>
            </div>
          ) : visibleDevices.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
              <MaterialIcon className="text-4xl text-slate-400">filter_alt_off</MaterialIcon>
              <p className="mt-2 font-semibold text-slate-950">Sin agentes en este filtro</p>
              <p className="mt-1 text-sm text-slate-500">Cambia el filtro para ver otros estados.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {visibleDevices.map((device) => {
                const isSelected = selectedDeviceId === device.device_id;
                const detailScreens = isSelected ? selectedDevice?.screens || [] : [];
                const online = isOnline(device.last_seen_at);
                const clientName = device.client_id ? clientById.get(device.client_id)?.name || "Cliente no encontrado" : "Sin cliente asignado";
                const locationName = device.location_id ? locationById.get(device.location_id)?.name || "Sede no encontrada" : "Sin sede asignada";

                return (
                  <article
                    key={device.id}
                    className={`flex min-h-[320px] flex-col gap-5 rounded-2xl border border-slate-200 bg-[#F8F9FA] p-5 shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:shadow-xl ${
                      isSelected ? selectedStateCardStyles[device.state] : stateCardStyles[device.state]
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white shadow-sm">
                          <img className="h-12 w-12 object-contain" src="/computadora.webp" alt="" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="truncate text-2xl font-bold text-slate-800">{device.enrollment_code || "Sin codigo"}</h4>
                          <div className="mt-1 flex min-w-0 items-center gap-2">
                            <p className="truncate font-mono text-xs text-slate-500">{device.device_id}</p>
                            <button className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" type="button" title="Copiar device id" onClick={() => void navigator.clipboard?.writeText(device.device_id)}>
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="grid shrink-0 justify-items-end gap-2 text-right">
                        <span className="text-xs font-semibold text-slate-500">{formatDate(device.last_seen_at)}</span>
                        <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                          <span className={`h-2.5 w-2.5 rounded-full ${online ? "bg-emerald-500" : "bg-slate-300"}`} />
                          {online ? "Online" : "Offline"}
                        </div>
                        <StatusBadge tone={stateTones[device.state]}>{stateLabels[device.state]}</StatusBadge>
                      </div>
                    </div>

                    {device.state !== "provisioning" ? (
                      <div className="grid gap-2.5">
                        <div className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-blue-700">
                          Cliente → Sede → Agente
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                            <Building2 className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Cliente</p>
                            <p className="mt-0.5 truncate text-sm font-bold text-slate-800">{clientName}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                            <MapPin className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Sede</p>
                            <p className="mt-0.5 truncate text-sm font-bold text-slate-800">{locationName}</p>
                          </div>
                        </div>
                        </div>
                      </div>
                    ) : null}

                    {device.state === "provisioning" ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-700">Sin vincular</p> : null}


                    <div className="mt-auto flex flex-col gap-4">
                      {isSelected && device.state !== "provisioning" ? (
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Pantallas</p>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{detailScreens.length}</span>
                          </div>
                          {detailScreens.length ? (
                            <div className="grid gap-1.5">
                              {detailScreens.map((screen) => (
                                <div key={screen.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5">
                                  <div className="flex items-center gap-2">
                                    <Monitor className="h-3.5 w-3.5 text-slate-500" />
                                    <span className="text-sm font-bold text-slate-800">{screen.output_name}</span>
                                  </div>
                                  <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-bold text-slate-500">
                                    <span>{screen.resolution}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-slate-500">Sin pantallas detectadas.</p>
                          )}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <AgentActionButton
                          icon={isSelected && device.state !== "provisioning" ? PencilLine : Eye}
                          onClick={() => (isSelected && device.state !== "provisioning" ? openEditDialog(device) : selectDevice(device.device_id))}
                        >
                          {isSelected && device.state !== "provisioning" ? "Actualizar detalle" : "Ver detalle"}
                        </AgentActionButton>
                        <div className="flex flex-wrap gap-2">
                          {device.state === "provisioning" ? (
                            <AgentActionButton variant="primary" icon={Link2} onClick={() => openLinkDialog(device)}>
                              Vincular
                            </AgentActionButton>
                          ) : null}
                          {device.state === "identify_screens" ? (
                            <>
                              <AgentActionButton icon={Monitor} onClick={() => navigate("/admin/screens")}>
                                Ver pantallas
                              </AgentActionButton>
                              <AgentActionButton
                                variant="primary"
                                icon={CheckCircle2}
                                onClick={() => {
                                  setSelectedDeviceId(device.device_id);
                                  void updateDeviceState(device.device_id, "ready").then((updated) => updated && refreshDevices(updated.device_id));
                                }}
                              >
                                Confirmar pantallas
                              </AgentActionButton>
                            </>
                          ) : null}
                          {device.state === "ready" ? (
                            <>
                              <AgentActionButton icon={Monitor} onClick={() => navigate("/admin/screens")}>
                                Ver pantallas
                              </AgentActionButton>
                              <AgentActionButton variant="primary" icon={Tv} onClick={() => navigate(`/admin/screens/device/${encodeURIComponent(device.device_id)}`)}>
                                Gestionar contenido
                              </AgentActionButton>
                              <AgentActionButton
                                icon={RotateCcw}
                                onClick={() => {
                                  setSelectedDeviceId(device.device_id);
                                  void updateDeviceState(device.device_id, "identify_screens").then((updated) => updated && refreshDevices(updated.device_id));
                                }}
                              >
                                Revisar HDMI
                              </AgentActionButton>
                              <AgentActionButton icon={Trash2} onClick={() => setDeviceToDelete(device)}>
                                Eliminar
                              </AgentActionButton>
                            </>
                          ) : null}
                          {device.state !== "ready" && device.state !== "provisioning" ? (
                            <AgentActionButton icon={Trash2} onClick={() => setDeviceToDelete(device)}>
                              Eliminar
                            </AgentActionButton>
                          ) : null}
                          {device.state === "provisioning" ? (
                            <AgentActionButton icon={Trash2} onClick={() => setDeviceToDelete(device)}>
                              Eliminar
                            </AgentActionButton>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </Card>

    </section>
  );
}
