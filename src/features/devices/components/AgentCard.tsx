import { memo } from "react";
import { Building2, CheckCircle2, Copy, Link2, MapPin, Monitor, PencilLine, Trash2, Tv, Unlink2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { StatusBadge } from "../../../components/admin/adminShared";
import type { Device } from "../types";
import { deviceSignature, formatDate, getAgentStateLabel, getAgentStateMessage, getBusinessModelLabel, getModeLabel, stateCardStyles, stateTones } from "../agentUi";

function AgentActionButton({
  children,
  icon: Icon,
  onClick,
  variant = "secondary",
  disabled = false,
  title,
  className = "",
}: {
  children: string;
  icon: LucideIcon;
  onClick: () => void;
  variant?: "primary" | "secondary" | "success" | "warning" | "danger";
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  const styles = {
    primary: "bg-[#00607A] text-white hover:bg-[#004d63]",
    secondary: "bg-[#DCE7E9] text-[#2C4C54] hover:bg-[#c9dadd]",
    success: "border border-emerald-300 bg-emerald-100 text-emerald-800 shadow-sm hover:border-emerald-400 hover:bg-emerald-200",
    warning: "border border-amber-300 bg-amber-100 text-amber-800 shadow-sm hover:border-amber-400 hover:bg-amber-200",
    danger: "border border-red-300 bg-red-100 text-red-800 shadow-sm hover:border-red-400 hover:bg-red-200",
  }[variant];

  return (
    <button className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`} type="button" onClick={onClick} disabled={disabled} title={title}>
      <Icon className="h-3 w-3" />
      {children}
    </button>
  );
}

export type AgentCardProps = {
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
  onDelete: (device: Device) => void;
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
  onDelete,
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
      className={`app-card flex flex-col gap-3 rounded-2xl border border-slate-300 bg-[#F8F9FA] p-4 shadow-[0_14px_32px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_18px_42px_rgba(15,23,42,0.16)] ${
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
                <AgentActionButton variant="success" icon={CheckCircle2} onClick={() => onConfirm(device.device_id)}>
                  Confirmar pantallas
                </AgentActionButton>
              ) : null}
              <AgentActionButton variant="warning" icon={PencilLine} onClick={() => onEdit(device)}>
                Editar
              </AgentActionButton>
              <AgentActionButton variant="danger" icon={Unlink2} onClick={() => onUnlink(device)} className="px-1.5 text-[10px]">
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
          <AgentActionButton variant="danger" icon={Trash2} onClick={() => onDelete(device)} className="px-2 text-[10px]">
            Eliminar
          </AgentActionButton>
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

export default AgentCard;
