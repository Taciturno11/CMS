import { useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, Copy, Link2, MapPin, Monitor, PencilLine, Trash2, Tv, Unlink2 } from "lucide-react";
import { memo, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { listClients, type Client } from "../../features/clients/clientApi";
import { activateDeviceWithDetails, deleteDevice, getDevice, listDevices, unlinkDevice, updateDeviceDetails, updateDeviceState } from "../../features/devices/deviceApi";
import type { Device, DeviceState } from "../../features/devices/types";
import { listLocations, type Location } from "../../features/locations/locationApi";
import { listDetectedScreens } from "../../features/screens/screenApi";
import { usePagination } from "../../hooks/usePagination";

type AgentFilter = "all" | DeviceState | "online" | "offline";
const AGENTS_REFRESH_INTERVAL_MS = 5000;

type AgentHardwareStats = {
  detectedScreens: number;
  missingScreens: number;
  screenResolutions: string[];
  detectedCaptures: number;
  missingCaptures: number;
  hasCaptureReport: boolean;
  configuredCaptureMissing: boolean;
};

const stateTones: Record<DeviceState, "neutral" | "sky" | "success" | "warning" | "dark"> = {
  provisioning: "warning",
  identify_screens: "sky",
  ready: "success",
};

const stateCardStyles: Record<DeviceState, string> = {
  provisioning: "hover:border-amber-300",
  identify_screens: "hover:border-sky-300",
  ready: "hover:border-emerald-300",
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

function getAgentStateLabel(device: Device, screenCount?: number) {
  if (device.state === "provisioning") return "Pendiente";
  if (device.state === "identify_screens" && screenCount && screenCount > 0) return "Detectadas";
  if (device.state === "identify_screens") return "Detectando";
  if (device.state === "ready" && screenCount === 0) return "Inconsistencia";
  return "Listo";
}

function getAgentStateMessage(device: Device, screenCount?: number, hasScreenCountError = false) {
  if (hasScreenCountError) return "No se pudo verificar pantallas detectadas.";
  if (device.state === "provisioning") return "";
  if (device.state === "identify_screens" && screenCount && screenCount > 0) return "";
  if (device.state === "identify_screens") return "Esperando reporte HDMI del agente.";
  if (device.state === "ready" && screenCount === 0) {
    return "Inconsistencia: agente listo sin pantallas detectadas.";
  }
  return "";
}

function getBusinessModelLabel(value: string) {
  if (value === "tv_publicidad") return "TV + publicidad";
  if (value === "menu_digital") return "Menu digital";
  return value || "Modelo no definido";
}

function getModeLabel(value: string) {
  if (value === "individual") return "Individual";
  if (value === "videowall") return "Videowall";
  if (value === "tv_live") return "TV live";
  return value || "Modo no definido";
}

function deviceSignature(device: Device) {
  return [
    device.device_id,
    device.enrollment_code,
    device.state,
    device.client_id,
    device.location_id,
    device.business_model,
    device.mode,
    device.player_id,
    device.last_seen_at,
    device.updated_at,
  ].join("|");
}

function deviceListSignature(devices: Device[]) {
  return devices
    .map(deviceSignature)
    .sort()
    .join(";");
}

function screenCountSignature(counts: Record<string, number>) {
  return Object.entries(counts)
    .sort(([firstId], [secondId]) => firstId.localeCompare(secondId))
    .map(([deviceId, count]) => `${deviceId}:${count}`)
    .join(";");
}

function hardwareStatsSignature(stats: Record<string, AgentHardwareStats>) {
  return Object.entries(stats)
    .sort(([firstId], [secondId]) => firstId.localeCompare(secondId))
    .map(
      ([deviceId, item]) =>
        `${deviceId}:${item.detectedScreens}:${item.missingScreens}:${item.screenResolutions.join(",")}:${item.detectedCaptures}:${item.missingCaptures}:${item.hasCaptureReport ? 1 : 0}:${item.configuredCaptureMissing ? 1 : 0}`,
    )
    .join(";");
}

function AgentActionButton({
  children,
  icon: Icon,
  onClick,
  variant = "secondary",
  disabled = false,
  title,
}: {
  children: string;
  icon: LucideIcon;
  onClick: () => void;
  variant?: "primary" | "secondary" | "success" | "warning" | "danger";
  disabled?: boolean;
  title?: string;
}) {
  const styles = {
    primary: "bg-[#00607A] text-white hover:bg-[#004d63]",
    secondary: "bg-[#DCE7E9] text-[#2C4C54] hover:bg-[#c9dadd]",
    success: "border border-emerald-300 bg-emerald-100 text-emerald-800 shadow-sm hover:border-emerald-400 hover:bg-emerald-200",
    warning: "border border-amber-300 bg-amber-100 text-amber-800 shadow-sm hover:border-amber-400 hover:bg-amber-200",
    danger: "border border-red-300 bg-red-100 text-red-800 shadow-sm hover:border-red-400 hover:bg-red-200",
  }[variant];

  return (
    <button className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles}`} type="button" onClick={onClick} disabled={disabled} title={title}>
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

type AgentCardProps = {
  device: Device;
  online: boolean;
  screenCount?: number;
  screenResolutions: string[];
  missingScreenCount: number;
  detectedCaptureCount: number;
  missingCaptureCount: number;
  hasCaptureReport: boolean;
  configuredCaptureMissing: boolean;
  hasScreenCountError: boolean;
  clientName: string;
  locationName: string;
  onCopy: (value: string) => void;
  onLink: (device: Device) => void;
  onEdit: (device: Device) => void;
  onUnlink: (device: Device) => void;
  onConfirm: (deviceId: string) => void;
  onViewScreens: (deviceId: string) => void;
  onManageContent: (deviceId: string) => void;
};

const AgentCard = memo(function AgentCard({
  device,
  online,
  screenCount,
  screenResolutions,
  missingScreenCount,
  detectedCaptureCount,
  missingCaptureCount,
  hasCaptureReport,
  configuredCaptureMissing,
  hasScreenCountError,
  clientName,
  locationName,
  onCopy,
  onLink,
  onEdit,
  onUnlink,
  onConfirm,
  onViewScreens,
  onManageContent,
}: AgentCardProps) {
  const safeScreenCount = screenCount ?? 0;
  const canConfirmScreens = device.state === "identify_screens" && !hasScreenCountError && safeScreenCount > 0;
  const canManageContent = device.state === "ready" && !hasScreenCountError && safeScreenCount > 0;
  const canReviewScreens = !hasScreenCountError && (safeScreenCount > 0 || device.state === "ready");
  const isDetectingHardware = device.state === "identify_screens" && !hasScreenCountError && safeScreenCount === 0;
  const usesCaptureMode = device.business_model === "tv_publicidad" || device.mode === "tv_live";
  const shouldShowCaptureStats = device.state === "provisioning" || usesCaptureMode || hasCaptureReport;
  const stateLabel = getAgentStateLabel(device, screenCount);
  const stateMessage = getAgentStateMessage(device, screenCount, hasScreenCountError);
  const agentTitle = device.player_id?.trim() || "Agente sin nombre";

  return (
    <article
      className={`flex flex-col gap-3 rounded-2xl border border-slate-300 bg-[#F8F9FA] p-4 shadow-[0_14px_32px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_18px_42px_rgba(15,23,42,0.16)] ${
        stateCardStyles[device.state]
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white shadow-sm">
            <img className="h-7 w-7 object-contain" src="/computadora.webp" alt="" />
          </div>
          <div className="min-w-0 space-y-1">
            <h4 className="truncate text-lg font-extrabold text-slate-800">{agentTitle}</h4>
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="truncate font-mono text-[10px] font-bold text-slate-600" title={device.enrollment_code || undefined}>
                enrollment: {device.enrollment_code || "Sin codigo"}
              </p>
              {device.enrollment_code ? (
                <button className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" type="button" title="Copiar enrollment" onClick={() => onCopy(device.enrollment_code)}>
                  <Copy className="h-3 w-3" />
                </button>
              ) : null}
            </div>
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="truncate font-mono text-[10px] font-bold text-slate-500" title={device.device_id}>
                ID: {device.device_id}
              </p>
              <button className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" type="button" title="Copiar device id" onClick={() => onCopy(device.device_id)}>
                <Copy className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
        <div className="grid shrink-0 justify-items-end gap-1 text-right">
          <StatusBadge tone={device.state === "ready" && safeScreenCount === 0 ? "warning" : stateTones[device.state]}>
            {isDetectingHardware ? (
              <span className="inline-flex items-center gap-1">
                <span>{stateLabel}</span>
                <span className="agent-detecting-dots" aria-hidden="true">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              </span>
            ) : (
              stateLabel
            )}
          </StatusBadge>
          <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500" title={online ? "Conectado recientemente" : "Sin conexion reciente"}>
            <span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-slate-300"}`} />
            {online ? "Online" : "Offline"}
          </div>
          <span className="text-[10px] font-medium text-slate-400">{formatDate(device.last_seen_at)}</span>
        </div>
      </div>

      {device.state !== "provisioning" ? (
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(130px,0.75fr)]">
          <div className="grid gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-blue-700">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{clientName}</span>
            </div>
            <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-600">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{locationName}</span>
            </div>
          </div>

          <div className="grid gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
            <span className="truncate text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-600">
              {getBusinessModelLabel(device.business_model)}
            </span>
            <span className="truncate text-xs font-semibold text-slate-500">
              {getModeLabel(device.mode)}
            </span>
          </div>
        </div>
      ) : null}

      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-[0_3px_10px_rgba(15,23,42,0.035)]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-slate-600">Hardware reportado</span>
          <span className="font-extrabold text-slate-900">{hasScreenCountError ? "Sin verificar" : `${safeScreenCount} pant.`}</span>
        </div>
        {!hasScreenCountError ? (
          <div className="grid gap-1 text-[11px] font-semibold text-slate-600">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="grid min-w-0 gap-1">
                <span className="min-w-0 truncate text-emerald-700">{safeScreenCount} {safeScreenCount === 1 ? "pantalla detectada" : "pantallas detectadas"}</span>
                {screenResolutions.length ? (
                  <div className="flex min-w-0 flex-wrap gap-1.5">
                    {screenResolutions.map((resolution, index) => (
                      <span
                        key={`${resolution}-${index}`}
                        className="max-w-[86px] truncate rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600"
                        title={resolution}
                      >
                        {resolution}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
              {canReviewScreens ? (
                <button
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-extrabold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                  type="button"
                  onClick={() => onViewScreens(device.device_id)}
                  title="Revisar pantallas detectadas"
                >
                  <Monitor className="h-3 w-3" />
                  Revisar
                </button>
              ) : null}
            </div>
            {missingScreenCount > 0 ? <span className="text-amber-700">{missingScreenCount} {missingScreenCount === 1 ? "pantalla no detectada" : "pantallas no detectadas"}</span> : null}
            {shouldShowCaptureStats ? (
              <>
                <span className="text-emerald-700">{detectedCaptureCount} {detectedCaptureCount === 1 ? "capturadora detectada" : "capturadoras detectadas"}</span>
                {missingCaptureCount > 0 ? <span className="text-amber-700">{missingCaptureCount === 1 ? "Capturadora no detectada" : `${missingCaptureCount} capturadoras no detectadas`}</span> : null}
              </>
            ) : null}
          </div>
        ) : null}
        {stateMessage ? (
          <p className={`font-semibold leading-5 ${hasScreenCountError || (device.state === "ready" && safeScreenCount === 0) ? "text-amber-700" : device.state === "ready" ? "text-emerald-700" : "text-slate-500"}`}>
            {stateMessage}
          </p>
        ) : null}
        {configuredCaptureMissing ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] font-bold leading-4 text-amber-800">
            La capturadora configurada no fue detectada.
          </p>
        ) : null}
      </div>

      {device.state === "provisioning" ? (
        <p className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800">
          Falta vincular este agente a un cliente y una sede.
        </p>
      ) : null}

      <div className="mt-auto flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {device.state === "provisioning" ? (
            <AgentActionButton variant="primary" icon={Link2} onClick={() => onLink(device)}>
              Vincular
            </AgentActionButton>
          ) : null}
          {device.state === "identify_screens" ? (
            <>
              {canConfirmScreens ? (
                <>
                  <AgentActionButton variant="success" icon={CheckCircle2} onClick={() => onConfirm(device.device_id)}>
                    Confirmar pantallas
                  </AgentActionButton>
                </>
              ) : null}
              <AgentActionButton variant="warning" icon={PencilLine} onClick={() => onEdit(device)}>
                Editar
              </AgentActionButton>
              <AgentActionButton variant="danger" icon={Unlink2} onClick={() => onUnlink(device)}>
                Desvincular
              </AgentActionButton>
            </>
          ) : null}
          {device.state === "ready" ? (
            <>
              {canManageContent ? (
                <AgentActionButton variant="primary" icon={Tv} onClick={() => onManageContent(device.device_id)}>
                  Gestionar contenido
                </AgentActionButton>
              ) : null}
              <AgentActionButton variant="warning" icon={PencilLine} onClick={() => onEdit(device)}>
                Editar
              </AgentActionButton>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}, areAgentCardPropsEqual);

function areAgentCardPropsEqual(previous: AgentCardProps, next: AgentCardProps) {
  return (
    previous.online === next.online &&
    previous.screenCount === next.screenCount &&
    previous.screenResolutions.join("|") === next.screenResolutions.join("|") &&
    previous.missingScreenCount === next.missingScreenCount &&
    previous.detectedCaptureCount === next.detectedCaptureCount &&
    previous.missingCaptureCount === next.missingCaptureCount &&
    previous.hasCaptureReport === next.hasCaptureReport &&
    previous.configuredCaptureMissing === next.configuredCaptureMissing &&
    previous.hasScreenCountError === next.hasScreenCountError &&
    previous.clientName === next.clientName &&
    previous.locationName === next.locationName &&
    deviceSignature(previous.device) === deviceSignature(next.device)
  );
}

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
              <div className="grid gap-2">
                <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
                  <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Codigo de vinculacion</span>
                  <Input
                    className={isEnrollmentCodeReadOnly ? "bg-slate-50 text-slate-500" : ""}
                    placeholder="BEBI-P6DJ"
                    readOnly={isEnrollmentCodeReadOnly}
                    value={enrollmentCode}
                    onChange={(event) => setEnrollmentCode(event.target.value.toUpperCase())}
                  />
                  <p className="min-h-8 text-xs font-medium leading-4 text-slate-500">
                    {isEnrollmentCodeReadOnly ? "Codigo generado por el Agent. No se modifica desde el CMS." : "Codigo visible que muestra el Agent en pantalla."}
                  </p>
                </div>
                  <div className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Nombre interno</span>
                    <Input placeholder="Agente comedor principal" value={agentName} onChange={(event) => setAgentName(event.target.value)} />
                    <p className="min-h-8 text-xs font-medium leading-4 text-slate-500">Etiqueta para identificar este agente dentro del CMS.</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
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
                </div>

                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Sede</span>
                  <Select
                    value={selectedLocationId}
                    options={locationOptions}
                    placeholder={selectedClientId ? "Seleccionar sede" : "Selecciona cliente"}
                    onChange={setSelectedLocationId}
                  />
                </div>
              </div>

              {!clients.length && !isCatalogLoading ? <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Sin clientes reales. Crea un cliente antes de vincular agentes.</p> : null}
              {clients.length > 0 && selectedClientLocations.length === 0 && !isCatalogLoading ? (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Cliente sin sedes. Crea una sede antes de vincular agentes.</p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modelo</span>
                  <Select
                    value={businessModel}
                    options={businessModelOptions}
                    onChange={(value) => {
                      setBusinessModel(value);
                      setMode(value === "tv_publicidad" ? "tv_live" : "individual");
                    }}
                  />
                </div>

                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modo</span>
                  <Select value={mode} options={modeOptions} onChange={setMode} />
                </div>
              </div>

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
                <h3 className="font-semibold text-slate-950">Editar vinculo</h3>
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
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Nombre interno</span>
                <Input placeholder="Agente comedor principal" value={agentName} onChange={(event) => setAgentName(event.target.value)} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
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
                </div>

                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Sede</span>
                  <Select
                    value={selectedLocationId}
                    options={locationOptions}
                    placeholder={selectedClientId ? "Seleccionar sede" : "Selecciona cliente"}
                    onChange={setSelectedLocationId}
                  />
                </div>
              </div>

              {!clients.length && !isCatalogLoading ? <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Sin clientes reales disponibles.</p> : null}
              {clients.length > 0 && selectedClientLocations.length === 0 && !isCatalogLoading ? (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Cliente sin sedes disponibles.</p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modelo</span>
                  <Select
                    value={businessModel}
                    options={businessModelOptions}
                    onChange={(value) => {
                      setBusinessModel(value);
                      setMode(value === "tv_publicidad" ? "tv_live" : "individual");
                    }}
                  />
                </div>

                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Modo</span>
                  <Select value={mode} options={modeOptions} onChange={setMode} />
                </div>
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

      {deviceToUnlink ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
          <div className="w-full max-w-[460px] rounded-lg border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700">
                <Unlink2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-950">Desvincular agente</h3>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  El agente volvera a pendiente. Se quitara su cliente, sede, nombre interno, pantallas detectadas y configuracion de contenido.
                </p>
              </div>
            </div>

            <div className="px-5 py-4">
              <p className="rounded-md bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                {deviceToUnlink.player_id || deviceToUnlink.enrollment_code || "Agente sin nombre"}
              </p>
              <p className="mt-2 break-all rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">{deviceToUnlink.device_id}</p>
              <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800">
                No se elimina el agente ni su historial. El Agent podra vincularse nuevamente con el mismo enrollment code.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <Button onClick={() => setDeviceToUnlink(null)}>Cancelar</Button>
              <Button variant="danger" onClick={() => void handleUnlinkDevice()}>
                Desvincular agente
              </Button>
            </div>
          </div>
        </div>
      ) : null}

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
