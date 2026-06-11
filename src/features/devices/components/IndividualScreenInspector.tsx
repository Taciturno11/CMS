import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import {
  CONTENT_FIT_OPTIONS,
  MOVE_DIRECTIONS,
  getOrientationLabel,
  type ContentFitMode,
  type MediaOrientation,
  type MoveDirection,
} from "../deviceContentLayout";
import type { DeviceScreen } from "../types";
import type { MediaItem } from "../../media/types";

type IndividualScreenInspectorProps = {
  hasSelectedOrientationMismatch: boolean;
  isEditingDistribution: boolean;
  selectedContentFitMode: ContentFitMode;
  selectedContentItem?: MediaItem;
  selectedContentOrientation: MediaOrientation;
  selectedScreen: DeviceScreen | null;
  selectedScreenOrientation: MediaOrientation;
  onChooseContent: () => void;
  onClearContent: (targetKey: string) => void;
  onFitModeChange: (targetKey: string, fitMode: ContentFitMode) => void;
  onMoveSelectedScreen: (direction: MoveDirection) => void;
  onRotationChange: (screenId: string, rotationValue: string) => void;
};

export default function IndividualScreenInspector({
  hasSelectedOrientationMismatch,
  isEditingDistribution,
  selectedContentFitMode,
  selectedContentItem,
  selectedContentOrientation,
  selectedScreen,
  selectedScreenOrientation,
  onChooseContent,
  onClearContent,
  onFitModeChange,
  onMoveSelectedScreen,
  onRotationChange,
}: IndividualScreenInspectorProps) {
  return (
    <Card className="overflow-hidden p-0 shadow-sm xl:self-start">
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-white px-3 py-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Inspector</p>
          <h3 className="mt-0.5 truncate text-base font-bold text-slate-950">
            {selectedScreen?.output_name || "Selecciona una pantalla"}
          </h3>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">Rotacion, ubicacion y contenido.</p>
        </div>
        {selectedScreen ? (
          <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${selectedScreen.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
            {selectedScreen.is_detected === false ? "No detectada" : "Detectada"}
          </span>
        ) : null}
      </div>

      {selectedScreen ? (
        <div className="grid gap-3 p-3">
          <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Resolucion</p>
              <p className="mt-0.5 font-mono text-xs font-bold text-slate-950">{selectedScreen.resolution}</p>
            </div>
            <div className="border-t border-slate-200 pt-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Contenido</p>
              <p className="mt-0.5 truncate text-xs font-bold text-blue-700">{selectedContentItem?.name || "Sin contenido"}</p>
              {selectedContentItem?.type === "image" ? (
                <p className={`mt-1 text-[11px] font-semibold ${hasSelectedOrientationMismatch ? "text-amber-700" : "text-slate-500"}`}>
                  Imagen {getOrientationLabel(selectedContentOrientation)} en pantalla {getOrientationLabel(selectedScreenOrientation)}
                </p>
              ) : null}
            </div>
          </div>

          {selectedContentItem ? (
            <div className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3">
              <label className="grid gap-1.5">
                <span className="text-xs font-bold text-slate-700">Ajuste de contenido</span>
                <Select
                  value={selectedContentFitMode}
                  options={CONTENT_FIT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                  onChange={(value) => onFitModeChange(selectedScreen.output_name, value as ContentFitMode)}
                />
              </label>
              <p className="text-[11px] font-medium leading-4 text-slate-500">
                {CONTENT_FIT_OPTIONS.find((option) => option.value === selectedContentFitMode)?.description}
              </p>
            </div>
          ) : null}

          <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3">
            <label className="grid gap-1.5">
              <span className="text-xs font-bold text-slate-700">Rotacion</span>
              <Select
                value={String(selectedScreen.rotation || 0)}
                options={[
                  { value: "0", label: "0 grados (Horizontal)" },
                  { value: "90", label: "90 grados (Vertical)" },
                  { value: "180", label: "180 grados" },
                  { value: "270", label: "270 grados" },
                ]}
                onChange={(value) => onRotationChange(selectedScreen.id, value)}
              />
            </label>

            <div className="grid gap-1.5">
              <span className="text-xs font-bold text-slate-700">Mover pantalla</span>
              {isEditingDistribution ? (
                <div className="grid grid-cols-2 gap-2">
                  {MOVE_DIRECTIONS.map((direction) => (
                    <button
                      key={direction.value}
                      className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                      type="button"
                      title={direction.label}
                      onClick={() => onMoveSelectedScreen(direction.value)}
                    >
                      {direction.label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-semibold leading-4 text-slate-500">
                  En modo revision no se puede mover. Usa Editar distribucion para corregir ubicaciones.
                </p>
              )}
            </div>
          </div>

          <div className="grid content-start gap-2 rounded-lg border border-slate-200 bg-white p-3">
            <button className="inline-flex items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100" type="button" onClick={onChooseContent}>
              Escoger contenido
            </button>
            <button className="inline-flex items-center justify-center rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50" type="button" disabled={!selectedContentItem} onClick={() => onClearContent(selectedScreen.output_name)}>
              Quitar contenido
            </button>
            <p className="text-[11px] font-medium leading-4 text-slate-500">
              {isEditingDistribution
                ? "No se permiten pantallas aisladas. Al guardar, HDMI-1 queda como origen del JSON del Agent."
                : "Puedes asignar contenido sin editar la distribucion fisica."}
            </p>
          </div>
        </div>
      ) : (
        <div className="p-3 text-xs font-semibold text-slate-500">Selecciona una pantalla de la pizarra.</div>
      )}
    </Card>
  );
}
