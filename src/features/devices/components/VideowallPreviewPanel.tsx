import { MaterialIcon } from "../../../components/admin/adminShared";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import {
  CONTENT_FIT_OPTIONS,
  getObjectFitClass,
  type ContentFitMode,
} from "../deviceContentLayout";
import { getBusinessModelLabel, getModeLabel } from "../agentUi";
import type { DeviceDetail, DeviceScreen } from "../types";
import type { MediaItem } from "../../media/types";

type BoardBounds = {
  minX: number;
  minY: number;
  width: number;
  height: number;
};

type VideowallPreviewPanelProps = {
  bounds: BoardBounds;
  detectedScreens: DeviceScreen[];
  device: DeviceDetail;
  hasWallOrderChanged: boolean;
  isTransmitting: boolean;
  selectedSwapIndex: number | null;
  virtualWallScreens: DeviceScreen[];
  getContentFitMode: (targetKey: string) => ContentFitMode;
  getContentItem: (targetKey: string) => MediaItem | undefined;
  onContentFitModeChange: (targetKey: string, fitMode: ContentFitMode) => void;
  onTransmit: () => void | Promise<void>;
  onWallScreenClick: (index: number) => void;
};

export default function VideowallPreviewPanel({
  bounds,
  detectedScreens,
  device,
  hasWallOrderChanged,
  isTransmitting,
  selectedSwapIndex,
  virtualWallScreens,
  getContentFitMode,
  getContentItem,
  onContentFitModeChange,
  onTransmit,
  onWallScreenClick,
}: VideowallPreviewPanelProps) {
  const videowallItem = getContentItem("videowall");
  const fitMode = getContentFitMode("videowall");
  const fitDescription = CONTENT_FIT_OPTIONS.find((option) => option.value === fitMode)?.description;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Card className="overflow-hidden bg-slate-100 p-0 shadow-sm">
        <div className="relative z-10 grid gap-2 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white">{getBusinessModelLabel(device.business_model)}</span>
            <span className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">{getModeLabel(device.mode)}</span>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-800">{detectedScreens.length} pantallas</span>
            {hasWallOrderChanged ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">Orden pendiente</span>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
            <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" disabled={isTransmitting} onClick={onTransmit}>
              <MaterialIcon className={`text-base ${isTransmitting ? "animate-spin" : ""}`}>{isTransmitting ? "sync" : "cast"}</MaterialIcon>
              {isTransmitting ? "Transmitiendo..." : "Transmitir"}
            </Button>
          </div>
        </div>

        <div className="p-2.5">
          <div className="rounded-lg bg-slate-100 p-2.5">
            <div
              className="relative mx-auto w-full"
              style={{
                aspectRatio: `${bounds.width} / ${bounds.height}`,
                maxHeight: "68vh",
              }}
            >
              {virtualWallScreens.length > 0 ? (
                <div
                  className="relative mx-auto w-full"
                  style={{
                    aspectRatio: `${bounds.width} / ${bounds.height}`,
                    maxHeight: "68vh",
                  }}
                >
                  <div className="absolute inset-0 overflow-hidden rounded-lg bg-slate-900 shadow-[0_18px_38px_rgba(15,23,42,0.20)]">
                    {videowallItem?.type === "image" ? (
                      <img
                        className={`h-full w-full ${getObjectFitClass(fitMode)}`}
                        src={videowallItem.url}
                        alt=""
                        draggable={false}
                      />
                    ) : videowallItem?.type === "video" ? (
                      <video
                        className={`h-full w-full ${getObjectFitClass(fitMode)}`}
                        src={videowallItem.url}
                        muted
                        loop
                        autoPlay
                        playsInline
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-center text-white/35">
                        <div>
                          <MaterialIcon className="text-5xl">connected_tv</MaterialIcon>
                          <p className="mt-2 text-sm font-semibold">Sin contenido asignado</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {virtualWallScreens.map((screen, index) => {
                    const left = ((screen.x - bounds.minX) / bounds.width) * 100;
                    const top = ((screen.y - bounds.minY) / bounds.height) * 100;
                    const width = (screen.width / bounds.width) * 100;
                    const height = (screen.height / bounds.height) * 100;
                    const isSelected = selectedSwapIndex === index;

                    return (
                      <div
                        key={screen.id}
                        className="absolute"
                        style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
                      >
                        <div
                          className={`relative h-full w-full cursor-pointer transition ${isSelected ? "ring-2 ring-blue-500 ring-offset-1 ring-offset-slate-100" : ""}`}
                          onClick={() => onWallScreenClick(index)}
                        >
                          <span className="pointer-events-none absolute inset-0 border border-slate-700/50 transition group-hover:border-white/30" />
                          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                            {screen.output_name}
                          </span>
                          <span className="absolute bottom-1.5 right-1.5 grid h-5 w-5 place-items-center rounded-full bg-blue-600 text-[9px] font-extrabold text-white shadow-lg">
                            {index + 1}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <Card className="h-fit p-3">
        <div className="grid gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Videowall</p>
            <h3 className="mt-0.5 text-sm font-bold text-slate-950">Configuracion del muro</h3>
          </div>
          <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Grid</p>
              <p className="mt-0.5 font-mono text-xs font-bold text-slate-950">
                {bounds.width} x {bounds.height}
              </p>
              <p className="text-[11px] text-slate-500">
                Filas: {bounds.height > 0 ? Math.round(bounds.height / (detectedScreens[0]?.height || 1080)) : 1}, Columnas:{" "}
                {bounds.width > 0 ? Math.round(bounds.width / (detectedScreens[0]?.width || 1920)) : 1}
              </p>
            </div>
            <div className="border-t border-slate-200 pt-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Orden</p>
              <p className="mt-0.5 text-[11px] text-slate-600">Click 2 pantallas para intercambiarlas</p>
            </div>
          </div>
          <div className="border-t border-slate-200 pt-1">
            <label className="grid gap-1.5">
              <span className="text-xs font-bold text-slate-700">Ajuste de contenido</span>
              <Select
                value={fitMode}
                options={CONTENT_FIT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                onChange={(value) => onContentFitModeChange("videowall", value as ContentFitMode)}
              />
            </label>
            <p className="mt-1 text-[11px] font-medium leading-4 text-slate-500">{fitDescription}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
