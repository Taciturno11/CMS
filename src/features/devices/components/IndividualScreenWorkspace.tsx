import type { CSSProperties, PointerEvent, RefObject } from "react";
import { MaterialIcon } from "../../../components/admin/adminShared";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import {
  WORKSPACE_EDGE_PADDING,
  WORKSPACE_HEADER_OFFSET,
  WORKSPACE_VISIBLE_MIN_HEIGHT,
  formatDate,
  getObjectFitClass,
  type ContentFitMode,
  type ScreenDragState,
} from "../deviceContentLayout";
import type { DeviceScreen } from "../types";
import type { MediaItem } from "../../media/types";

type FreeLayoutMetrics = {
  positions: Map<string, { left: number; top: number }>;
  groupWidth: number;
  groupHeight: number;
  width: string;
  height: number;
  previewWidth: number;
  previewHeight: number;
};

type IndividualScreenWorkspaceProps = {
  configuredCaptureIsMissing: boolean;
  detectedScreensCount: number;
  freeLayoutMetrics: FreeLayoutMetrics;
  hasPendingLayoutSave: boolean;
  hasUnconfirmedScreens: boolean;
  isEditingDistribution: boolean;
  isTransmitting: boolean;
  latestHardwareReport: string | null;
  layoutScreens: DeviceScreen[];
  missingScreensCount: number;
  missingScreensWithContentCount: number;
  screenDragState: ScreenDragState | null;
  selectedTargetKey: string;
  workspaceRef: RefObject<HTMLDivElement | null>;
  getContentFitMode: (targetKey: string) => ContentFitMode;
  getContentItem: (targetKey: string) => MediaItem | undefined;
  onCancelDistributionEdit: () => void;
  onClearScreenDrag: (event?: PointerEvent<HTMLDivElement>) => void;
  onRestoreDetectedDistribution: () => void;
  onSaveScreenLayout: () => void | Promise<void>;
  onScreenPointerDown: (event: PointerEvent<HTMLDivElement>, outputName: string) => void;
  onScreenPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onScreenPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  onSelectTarget: (targetKey: string) => void;
  onSetEditingDistribution: (isEditing: boolean) => void;
  onTransmitContent: () => void | Promise<void>;
};

export default function IndividualScreenWorkspace({
  configuredCaptureIsMissing,
  detectedScreensCount,
  freeLayoutMetrics,
  hasPendingLayoutSave,
  hasUnconfirmedScreens,
  isEditingDistribution,
  isTransmitting,
  latestHardwareReport,
  layoutScreens,
  missingScreensCount,
  missingScreensWithContentCount,
  screenDragState,
  selectedTargetKey,
  workspaceRef,
  getContentFitMode,
  getContentItem,
  onCancelDistributionEdit,
  onClearScreenDrag,
  onRestoreDetectedDistribution,
  onSaveScreenLayout,
  onScreenPointerDown,
  onScreenPointerMove,
  onScreenPointerUp,
  onSelectTarget,
  onSetEditingDistribution,
  onTransmitContent,
}: IndividualScreenWorkspaceProps) {
  return (
    <Card
      className="overflow-hidden bg-slate-100 p-0 shadow-sm"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(15,23,42,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.06) 1px, transparent 1px)",
        backgroundSize: "32px 32px",
      }}
    >
      <div ref={workspaceRef} className="min-h-[560px] overflow-y-auto overflow-x-hidden md:min-h-[620px]">
        {layoutScreens.length ? (
          <div
            className="relative"
            style={{
              width: "100%",
              minWidth: "100%",
              minHeight: Math.max(freeLayoutMetrics.height, WORKSPACE_VISIBLE_MIN_HEIGHT),
            }}
          >
            <div className="relative z-10 grid gap-2 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-extrabold text-slate-800">
                  {detectedScreensCount} pantallas
                </span>
                {latestHardwareReport ? <span className="text-xs font-semibold text-slate-500">{formatDate(latestHardwareReport)}</span> : null}
                {missingScreensCount ? <span className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700">{missingScreensCount} no detectadas</span> : null}
                <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 text-[11px] font-bold text-slate-600 backdrop-blur-sm">
                  <MaterialIcon className="text-base">open_with</MaterialIcon>
                  {isEditingDistribution ? "Modo edicion" : "Distribucion detectada"}
                </span>
                {hasUnconfirmedScreens ? (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800">
                    El agente reporto cambios en las pantallas detectadas
                  </span>
                ) : null}
                {missingScreensWithContentCount || configuredCaptureIsMissing ? (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800">Revisar hardware</span>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                {isEditingDistribution ? (
                  <>
                    <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" onClick={onSaveScreenLayout}>
                      <MaterialIcon className="text-base">save</MaterialIcon>
                      Guardar
                    </Button>
                    <Button className="px-2.5 py-1.5 text-[11px]" onClick={onCancelDistributionEdit}>
                      Cancelar
                    </Button>
                    <Button className="col-span-2 px-2.5 py-1.5 text-[11px] sm:col-span-1" onClick={onRestoreDetectedDistribution}>
                      Restaurar
                    </Button>
                  </>
                ) : (
                  <>
                    <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" disabled={isTransmitting} onClick={onTransmitContent}>
                      <MaterialIcon className={`text-base ${isTransmitting ? "animate-spin" : ""}`}>{isTransmitting ? "sync" : "cast"}</MaterialIcon>
                      {isTransmitting ? "Transmitiendo..." : "Transmitir"}
                    </Button>
                    {hasPendingLayoutSave ? (
                      <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" onClick={onSaveScreenLayout}>
                        <MaterialIcon className="text-base">task_alt</MaterialIcon>
                        Confirmar
                      </Button>
                    ) : null}
                    <Button className="px-2.5 py-1.5 text-[11px]" onClick={() => onSetEditingDistribution(true)}>
                      Editar
                    </Button>
                    {hasUnconfirmedScreens ? (
                      <Button className="col-span-2 px-2.5 py-1.5 text-[11px] sm:col-span-1" onClick={onRestoreDetectedDistribution}>
                        Restaurar
                      </Button>
                    ) : null}
                  </>
                )}
              </div>
            </div>

            <div className="pointer-events-none absolute inset-0 rounded-xl border border-slate-300/50 bg-white/10" />
            <div
              className="flex items-center justify-center"
              style={{
                minHeight: Math.max(
                  WORKSPACE_VISIBLE_MIN_HEIGHT - WORKSPACE_HEADER_OFFSET,
                  freeLayoutMetrics.groupHeight + WORKSPACE_EDGE_PADDING * 2,
                ),
              }}
            >
              <div
                className="relative"
                style={{
                  width: freeLayoutMetrics.groupWidth,
                  height: freeLayoutMetrics.groupHeight,
                }}
              >
                {layoutScreens.map((screen) => {
                  const position = freeLayoutMetrics.positions.get(screen.output_name) ?? { left: 0, top: 0 };
                  const content = getContentItem(screen.output_name);
                  const isSelected = selectedTargetKey === screen.output_name;
                  const dragState = screenDragState?.outputName === screen.output_name ? screenDragState : null;
                  const isDragging = Boolean(dragState);
                  const placeholderIcon = content?.type === "video" ? "videocam" : "image";
                  const rotation = ((screen.rotation || 0) % 360 + 360) % 360;
                  const fitMode = getContentFitMode(screen.output_name);
                  const isQuarterTurn = rotation === 90 || rotation === 270;
                  const usesRotatedImageCanvas = content?.type === "image" && isQuarterTurn;
                  const contentLayerStyle: CSSProperties = usesRotatedImageCanvas
                    ? {
                        width: freeLayoutMetrics.previewHeight,
                        height: freeLayoutMetrics.previewWidth,
                        left: Math.round((freeLayoutMetrics.previewWidth - freeLayoutMetrics.previewHeight) / 2),
                        top: Math.round((freeLayoutMetrics.previewHeight - freeLayoutMetrics.previewWidth) / 2),
                        transform: `rotate(${-rotation}deg)`,
                        transformOrigin: "center center",
                      }
                    : {
                        inset: 0,
                      };

                  return (
                    <div
                      key={screen.id}
                      className={`group absolute grid place-items-center text-left ${isEditingDistribution ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${isDragging ? "scale-[0.98] opacity-80" : ""} transition`}
                      role="button"
                      tabIndex={0}
                      style={{
                        left: position.left,
                        top: position.top,
                        width: freeLayoutMetrics.previewWidth,
                        height: freeLayoutMetrics.previewHeight,
                        touchAction: "none",
                        transform: dragState ? `translate(${dragState.deltaX}px, ${dragState.deltaY}px) scale(1.03)` : undefined,
                        transformOrigin: "center center",
                        zIndex: isDragging ? 20 : isSelected ? 10 : 1,
                      }}
                      onPointerDown={(event) => onScreenPointerDown(event, screen.output_name)}
                      onPointerMove={onScreenPointerMove}
                      onPointerUp={onScreenPointerUp}
                      onPointerCancel={onClearScreenDrag}
                      onLostPointerCapture={onClearScreenDrag}
                      onClick={() => onSelectTarget(screen.output_name)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") onSelectTarget(screen.output_name);
                      }}
                    >
                      <div
                        className={`relative overflow-hidden rounded-lg bg-slate-900 shadow-[0_18px_38px_rgba(15,23,42,0.20)] ${
                          isSelected
                            ? "ring-2 ring-blue-500 ring-offset-1 ring-offset-slate-100"
                            : "ring-1 ring-slate-900/10 group-hover:ring-2 group-hover:ring-blue-300"
                        }`}
                        style={{
                          width: freeLayoutMetrics.previewWidth,
                          height: freeLayoutMetrics.previewHeight,
                          transform: `rotate(${rotation}deg)`,
                          transformOrigin: "center center",
                        }}
                      >
                        <div className="absolute" style={contentLayerStyle}>
                          {content?.type === "image" ? <img className={`h-full w-full ${getObjectFitClass(fitMode)} opacity-95`} src={content.url} alt="" draggable={false} /> : null}
                          {content?.type === "video" ? <video className={`h-full w-full ${getObjectFitClass(fitMode)} opacity-95`} src={content.url} muted loop autoPlay playsInline /> : null}
                          {!content ? (
                            <div className="absolute inset-0 grid place-items-center text-white/35">
                              <MaterialIcon className="text-5xl">{placeholderIcon}</MaterialIcon>
                            </div>
                          ) : null}
                        </div>
                        <span className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-white backdrop-blur-sm ${isSelected ? "bg-blue-600/90" : "bg-black/60"}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${screen.is_detected === false ? "bg-amber-300" : "bg-emerald-400"}`} />
                          {screen.output_name}
                        </span>
                        {isEditingDistribution ? (
                          <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/45 px-2 py-1 text-[10px] font-bold text-white/80 opacity-0 transition group-hover:opacity-100">
                            Arrastra
                          </span>
                        ) : null}
                        <span className="pointer-events-none absolute inset-0 rounded-lg border border-white/0 transition group-hover:border-white/20" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid min-h-[360px] place-items-center rounded-lg border border-dashed border-slate-300 bg-white/45 text-center text-sm font-semibold text-slate-600">
            Sin pantallas detectadas para componer.
          </div>
        )}
      </div>
    </Card>
  );
}
