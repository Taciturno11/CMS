import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRef } from "react";
import { MaterialIcon, StatsCard } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { listClients, type Client } from "../../features/clients/clientApi";
import { AGENTS_REFRESH_INTERVAL_MS, deviceListSignature, deviceSignature, hardwareStatsSignature, isOnline, screenCountSignature, type AgentFilter, type AgentHardwareStats } from "../../features/devices/agentUi";
import AgentCard from "../../features/devices/components/AgentCard";
import AgentDeleteConfirmModal from "../../features/devices/components/AgentDeleteConfirmModal";
import AgentEditModal from "../../features/devices/components/AgentEditModal";
import AgentLinkModal from "../../features/devices/components/AgentLinkModal";
import AgentUnlinkConfirmModal from "../../features/devices/components/AgentUnlinkConfirmModal";
import { activateDeviceWithDetails, deleteDevice, getDevice, listDevices, unlinkDevice, updateDeviceDetails, updateDeviceState } from "../../features/devices/deviceApi";
import type { Device, DeviceDetail } from "../../features/devices/types";
import { listLocations, type Location } from "../../features/locations/locationApi";
import { listDetectedScreens } from "../../features/screens/screenApi";
import { usePagination } from "../../hooks/usePagination";

export default function PlayersPage() {
  const navigate = useNavigate();
  const isAutoRefreshingRef = useRef(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [screenCountsByDeviceId, setScreenCountsByDeviceId] = useState<Record<string, number>>({});
  const [hardwareStatsByDeviceId, setHardwareStatsByDeviceId] = useState<Record<string, AgentHardwareStats>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [enrollmentCode, setEnrollmentCode] = useState("");
  const [isEnrollmentCodeReadOnly, setIsEnrollmentCodeReadOnly] = useState(false);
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
  const [deviceToUnlink, setDeviceToUnlink] = useState<Device | null>(null);
  const [deviceToDelete, setDeviceToDelete] = useState<Device | null>(null);
  const [deviceDeleteDetail, setDeviceDeleteDetail] = useState<DeviceDetail | null>(null);
  const [isDeleteDetailLoading, setIsDeleteDetailLoading] = useState(false);
  const [linkingDeviceId, setLinkingDeviceId] = useState("");
  const [editingDeviceId, setEditingDeviceId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [screenCountsError, setScreenCountsError] = useState("");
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
        const firstCreatedAt = new Date(first.registered_at || first.created_at).getTime();
        const secondCreatedAt = new Date(second.registered_at || second.created_at).getTime();
        if (firstCreatedAt !== secondCreatedAt) return secondCreatedAt - firstCreatedAt;

        return first.device_id.localeCompare(second.device_id);
      });
  }, [activeFilter, agentSearch, clientById, devices, locationById, selectedFilterClientId, selectedFilterLocationId]);
  const devicesPagination = usePagination(visibleDevices, [activeFilter, agentSearch, selectedFilterClientId, selectedFilterLocationId]);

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

  function applyDevices(nextDevices: Device[]) {
    setDevices((currentDevices) => {
      if (deviceListSignature(currentDevices) === deviceListSignature(nextDevices)) return currentDevices;

      const currentByDeviceId = new Map(currentDevices.map((device) => [device.device_id, device]));
      return nextDevices.map((device) => {
        const currentDevice = currentByDeviceId.get(device.device_id);
        return currentDevice && deviceSignature(currentDevice) === deviceSignature(device) ? currentDevice : device;
      });
    });
  }

  async function refreshDevices({ silent = false }: { silent?: boolean } = {}) {
    if (!silent) setIsLoading(true);
    setScreenCountsError("");
    try {
      const [devicesResult, screensResult] = await Promise.allSettled([listDevices(), listDetectedScreens()]);

      if (devicesResult.status === "fulfilled") {
        const nextDevices = devicesResult.value;
        applyDevices(nextDevices);

        const details = await Promise.all(nextDevices.map((device) => getDevice(device.device_id)));
        const nextHardwareStats = details.reduce<Record<string, AgentHardwareStats>>((result, detail) => {
          if (!detail) return result;

          const detectedScreens = detail.screens.filter((screen) => screen.is_detected !== false);
          const detectedCaptures = detail.capture_devices.filter((captureDevice) => captureDevice.is_detected !== false);
          const missingCaptures = detail.capture_devices.filter((captureDevice) => captureDevice.is_detected === false);
          const inputSource = detail.tv_config?.input_source;

          result[detail.device_id] = {
            detectedScreens: detectedScreens.length,
            missingScreens: detail.screens.filter((screen) => screen.is_detected === false).length,
            screenResolutions: detectedScreens.map((screen) => screen.resolution).filter(Boolean),
            detectedCaptures: detectedCaptures.length,
            missingCaptures: missingCaptures.length,
            hasCaptureReport: detail.capture_devices.length > 0,
            configuredCaptureMissing: Boolean(inputSource && detail.capture_devices.some((captureDevice) => captureDevice.capture_id === inputSource && captureDevice.is_detected === false)),
          };

          return result;
        }, {});

        setHardwareStatsByDeviceId((currentStats) => (hardwareStatsSignature(currentStats) === hardwareStatsSignature(nextHardwareStats) ? currentStats : nextHardwareStats));
      }

      if (screensResult.status === "fulfilled") {
        const nextScreenCounts = screensResult.value.reduce<Record<string, number>>((result, group) => {
          result[group.deviceId] = group.detectedScreenCount ?? group.screens.filter((screen) => screen.isDetected !== false).length;
          return result;
        }, {});
        setScreenCountsByDeviceId((currentCounts) => (screenCountSignature(currentCounts) === screenCountSignature(nextScreenCounts) ? currentCounts : nextScreenCounts));
      } else {
        setScreenCountsByDeviceId({});
        setScreenCountsError("No se pudo verificar pantallas detectadas.");
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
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
    const intervalId = window.setInterval(() => {
      if (document.hidden || isAutoRefreshingRef.current) return;

      isAutoRefreshingRef.current = true;
      void refreshDevices({ silent: true }).finally(() => {
        isAutoRefreshingRef.current = false;
      });
    }, AGENTS_REFRESH_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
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

  function openLinkDialog(device?: Device) {
    if (!clients.length) {
      setStatusMessage("Primero crea un cliente real.");
      return;
    }
    setAgentName(device?.player_id ?? "");
    setEnrollmentCode(device?.enrollment_code ?? "");
    setIsEnrollmentCodeReadOnly(Boolean(device?.enrollment_code));
    setLinkingDeviceId(device?.device_id ?? "");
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
    setAgentName(device.player_id ?? "");
    setIsEditDialogOpen(true);
  }

  function openDeleteDialog(device: Device) {
    setDeviceToDelete(device);
    setDeviceDeleteDetail(null);
    setIsDeleteDetailLoading(true);
    void getDevice(device.device_id)
      .then((detail) => setDeviceDeleteDetail(detail))
      .finally(() => setIsDeleteDetailLoading(false));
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
    await refreshDevices();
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
      name: agentName.trim() || undefined,
    });

    if (!updated) {
      setStatusMessage("No se pudo actualizar el detalle.");
      return;
    }

    setAgentName("");
    setIsEditDialogOpen(false);
    setStatusMessage("Detalle del agente actualizado.");
    await refreshDevices();
  }

  async function handleDeleteDevice() {
    if (!deviceToDelete) return;
    const deleted = await deleteDevice(deviceToDelete.device_id);
    if (!deleted) {
      setStatusMessage("No se pudo eliminar el agente.");
      return;
    }

    setStatusMessage("Agente eliminado.");
    setDeviceToDelete(null);
    setDeviceDeleteDetail(null);
    await refreshDevices();
  }

  async function handleUnlinkDevice() {
    if (!deviceToUnlink) return;
    const unlinked = await unlinkDevice(deviceToUnlink.device_id);
    if (!unlinked) {
      setStatusMessage("No se pudo desvincular el agente.");
      return;
    }

    setStatusMessage("Agente desvinculado. Volvio a pendiente.");
    setDeviceToUnlink(null);
    await refreshDevices();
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

      {statusMessage ? <p className="text-sm font-medium text-slate-600">{statusMessage}</p> : null}
      {catalogError ? <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{catalogError}</p> : null}
      {screenCountsError ? <p className="rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">{screenCountsError}</p> : null}

      {isLinkDialogOpen ? (
        <AgentLinkModal
          enrollmentCode={enrollmentCode}
          isEnrollmentCodeReadOnly={isEnrollmentCodeReadOnly}
          agentName={agentName}
          selectedClientId={selectedClientId}
          selectedLocationId={selectedLocationId}
          businessModel={businessModel}
          mode={mode}
          clientOptions={clientOptions}
          locationOptions={locationOptions}
          businessModelOptions={businessModelOptions}
          modeOptions={modeOptions}
          isCatalogLoading={isCatalogLoading}
          hasClients={clients.length > 0}
          hasSelectedClientLocations={selectedClientLocations.length > 0}
          catalogsReady={catalogsReady}
          detectedScreensCount={linkingDeviceId ? (screenCountsByDeviceId[linkingDeviceId] ?? 0) : 0}
          onEnrollmentCodeChange={setEnrollmentCode}
          onAgentNameChange={setAgentName}
          onClientChange={(value) => {
            setSelectedClientId(value);
            setSelectedLocationId(locations.find((location) => location.clientId === value)?.id || "");
          }}
          onLocationChange={setSelectedLocationId}
          onBusinessModelChange={(value) => {
            setBusinessModel(value);
            setMode(value === "tv_publicidad" ? "tv_live" : "individual");
          }}
          onModeChange={setMode}
          onClose={() => {
            setIsLinkDialogOpen(false);
            setLinkingDeviceId("");
          }}
          onSubmit={handleActivate}
        />
      ) : null}

      {isEditDialogOpen ? (
        <AgentEditModal
          agentName={agentName}
          selectedClientId={selectedClientId}
          selectedLocationId={selectedLocationId}
          businessModel={businessModel}
          mode={mode}
          clientOptions={clientOptions}
          locationOptions={locationOptions}
          businessModelOptions={businessModelOptions}
          modeOptions={modeOptions}
          isCatalogLoading={isCatalogLoading}
          hasClients={clients.length > 0}
          hasSelectedClientLocations={selectedClientLocations.length > 0}
          catalogsReady={catalogsReady}
          detectedScreensCount={editingDeviceId ? (screenCountsByDeviceId[editingDeviceId] ?? 0) : 0}
          onAgentNameChange={setAgentName}
          onClientChange={(value) => {
            setSelectedClientId(value);
            setSelectedLocationId(locations.find((location) => location.clientId === value)?.id || "");
          }}
          onLocationChange={setSelectedLocationId}
          onBusinessModelChange={(value) => {
            setBusinessModel(value);
            setMode(value === "tv_publicidad" ? "tv_live" : "individual");
          }}
          onModeChange={setMode}
          onClose={() => setIsEditDialogOpen(false)}
          onSubmit={handleUpdateDetails}
        />
      ) : null}

      {deviceToDelete ? (
        <AgentDeleteConfirmModal
          device={deviceToDelete}
          detail={deviceDeleteDetail}
          isLoadingDetail={isDeleteDetailLoading}
          onClose={() => {
            setDeviceToDelete(null);
            setDeviceDeleteDetail(null);
          }}
          onConfirm={() => void handleDeleteDevice()}
        />
      ) : null}

      {deviceToUnlink ? <AgentUnlinkConfirmModal device={deviceToUnlink} onClose={() => setDeviceToUnlink(null)} onConfirm={() => void handleUnlinkDevice()} /> : null}

      <div className="grid gap-4">
          <div className="mb-4 grid gap-3 rounded-xl border border-slate-300 bg-white p-3 shadow-[0_10px_24px_rgba(15,23,42,0.08)] md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_220px_220px_auto] xl:items-end">
            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Buscar</span>
              <Input placeholder="Nombre, codigo, cliente o sede" value={agentSearch} onChange={(event) => setAgentSearch(event.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Cliente</span>
              <Select
                value={selectedFilterClientId}
                options={filterClientOptions}
                onChange={(value) => {
                  setSelectedFilterClientId(value);
                  setSelectedFilterLocationId("all");
                }}
              />
            </div>
            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Sede</span>
              <Select value={selectedFilterLocationId} options={filterLocationOptions} onChange={setSelectedFilterLocationId} />
            </div>
            <div className="flex flex-wrap gap-2 xl:justify-end">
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
            <>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {devicesPagination.paginatedItems.map((device) => {
                const online = isOnline(device.last_seen_at);
                const clientName = device.client_id ? clientById.get(device.client_id)?.name || "Cliente no encontrado" : "Sin cliente asignado";
                const locationName = device.location_id ? locationById.get(device.location_id)?.name || "Sede no encontrada" : "Sin sede asignada";

                return (
                  <AgentCard
                    key={device.id}
                    device={device}
                    online={online}
                    screenCount={screenCountsError ? undefined : screenCountsByDeviceId[device.device_id] ?? 0}
                    screenResolutions={hardwareStatsByDeviceId[device.device_id]?.screenResolutions ?? []}
                    missingScreenCount={hardwareStatsByDeviceId[device.device_id]?.missingScreens ?? 0}
                    detectedCaptureCount={hardwareStatsByDeviceId[device.device_id]?.detectedCaptures ?? 0}
                    missingCaptureCount={hardwareStatsByDeviceId[device.device_id]?.missingCaptures ?? 0}
                    hasCaptureReport={hardwareStatsByDeviceId[device.device_id]?.hasCaptureReport ?? false}
                    configuredCaptureMissing={hardwareStatsByDeviceId[device.device_id]?.configuredCaptureMissing ?? false}
                    hasScreenCountError={Boolean(screenCountsError)}
                    clientName={clientName}
                    locationName={locationName}
                    onCopy={(value) => void navigator.clipboard?.writeText(value)}
                    onLink={openLinkDialog}
                    onEdit={openEditDialog}
                    onUnlink={setDeviceToUnlink}
                    onDelete={openDeleteDialog}
                    onConfirm={(deviceId) => {
                      void updateDeviceState(deviceId, "ready").then((updated) => updated && refreshDevices());
                    }}
                    onViewScreens={(deviceId) => navigate(`/admin/screens?deviceId=${encodeURIComponent(deviceId)}`)}
                    onManageContent={(deviceId) => navigate(`/admin/screens/device/${encodeURIComponent(deviceId)}`)}
                  />
                );
                })}
              </div>
              <Pagination
                page={devicesPagination.page}
                pageSize={devicesPagination.pageSize}
                totalItems={devicesPagination.totalItems}
                totalPages={devicesPagination.totalPages}
                itemLabel="agentes"
                onPageChange={devicesPagination.setPage}
              />
            </>
          )}
      </div>

    </section>
  );
}
