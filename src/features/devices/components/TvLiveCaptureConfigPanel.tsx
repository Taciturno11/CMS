import type { CSSProperties } from "react";
import { MaterialIcon } from "../../../components/admin/adminShared";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import type { UpdateDeviceTvConfigPayload, TvLivePlaylistItemPayload } from "../deviceApi";
import type { DeviceDetail, TvLiveEvent, TvOverlayPosition, TvOverlayVisibilityMode } from "../types";

type TvLiveCaptureConfigPanelProps = {
  device: DeviceDetail;
  isClientScope: boolean;
  tvForm: UpdateDeviceTvConfigPayload;
  selectedPlaylistItem: TvLivePlaylistItemPayload | null;
  selectedPlaylistItemId: string;
  selectedPlaylistItemIndex: number;
  isAddingPlaylistItem: boolean;
  hasTvLiveLocalChanges: boolean;
  hbOverlayEnabled: boolean;
  tvLiveEvent: TvLiveEvent | null;
  panelHeightStyle?: CSSProperties & Record<"--tv-live-preview-height", string>;
  updateTvForm: <K extends keyof UpdateDeviceTvConfigPayload>(key: K, value: UpdateDeviceTvConfigPayload[K]) => void;
  updatePlaylistItem: (itemId: string, patch: Partial<TvLivePlaylistItemPayload>) => void;
  removePlaylistItem: (itemId: string) => void;
  setSelectedPlaylistItemId: (itemId: string) => void;
  setIsAddingPlaylistItem: (value: boolean) => void;
  setStatusMessage: (message: string) => void;
  setHbOverlayEnabled: (value: boolean) => void;
  onSaveDraft: () => void;
  onDiscardLocalChanges: () => void;
};

export default function TvLiveCaptureConfigPanel({
  device,
  isClientScope,
  tvForm,
  selectedPlaylistItem,
  selectedPlaylistItemId,
  selectedPlaylistItemIndex,
  isAddingPlaylistItem,
  hasTvLiveLocalChanges,
  hbOverlayEnabled,
  tvLiveEvent,
  panelHeightStyle,
  updateTvForm,
  updatePlaylistItem,
  removePlaylistItem,
  setSelectedPlaylistItemId,
  setIsAddingPlaylistItem,
  setStatusMessage,
  setHbOverlayEnabled,
  onSaveDraft,
  onDiscardLocalChanges,
}: TvLiveCaptureConfigPanelProps) {
  return (
    <Card
      className="flex flex-col overflow-hidden p-3.5 xl:h-[var(--tv-live-preview-height)] xl:max-h-[var(--tv-live-preview-height)]"
      style={panelHeightStyle}
    >
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <div className="grid min-h-full content-start gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-950">Configuracion de captura</h3>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-500">TV Live</span>
          </div>
          {!isClientScope ? (
            <div className="grid min-w-0 grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs sm:grid-cols-[minmax(0,1fr)_70px_70px_58px]">
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">Source</span>
                <div className="mt-1 min-w-0 truncate rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700">
                  {device.capture_devices.length > 0
                    ? (() => {
                        const cd = device.capture_devices.find((d) => d.capture_id === tvForm.input_source) ?? device.capture_devices[0];
                        return cd.name || "Capturadora detectada";
                      })()
                    : tvForm.input_source}
                </div>
              </div>
              <label className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">Width</span>
                <input
                  className="mt-1 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  min={1}
                  type="number"
                  value={tvForm.input_width}
                  onChange={(event) => updateTvForm("input_width", Number(event.target.value))}
                />
              </label>
              <label className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">Height</span>
                <input
                  className="mt-1 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  min={1}
                  type="number"
                  value={tvForm.input_height}
                  onChange={(event) => updateTvForm("input_height", Number(event.target.value))}
                />
              </label>
              <label className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">FPS</span>
                <input
                  className="mt-1 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  min={1}
                  type="number"
                  value={tvForm.input_framerate}
                  onChange={(event) => updateTvForm("input_framerate", Number(event.target.value))}
                />
              </label>
            </div>
          ) : null}
          <div className="grid gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-700">Overlay / banner</span>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                <input className="h-4 w-4 accent-blue-600" type="checkbox" checked={tvForm.overlay_enabled} onChange={(event) => updateTvForm("overlay_enabled", event.target.checked)} />
                Activado
              </label>
            </div>
            <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs sm:grid-cols-[minmax(0,1fr)_76px_84px]">
              <label className="inline-flex min-w-0 items-center gap-2 px-1 font-bold text-slate-700">
                <input className="h-4 w-4 accent-blue-600" type="checkbox" checked={tvForm.overlay_playlist_enabled} onChange={(event) => updateTvForm("overlay_playlist_enabled", event.target.checked)} />
                <span className="truncate">Playlist</span>
              </label>
              {tvForm.overlay_playlist_enabled ? (
                <>
                  <label className="grid min-w-0 gap-0.5">
                    <span className="text-[10px] font-bold text-slate-700">Oculto</span>
                    <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.hidden_seconds} onChange={(event) => updateTvForm("hidden_seconds", Number(event.target.value))} />
                  </label>
                  <label className="grid min-w-0 gap-0.5">
                    <span className="truncate text-[10px] font-bold text-slate-700">Transicion</span>
                    <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.transition_seconds} onChange={(event) => updateTvForm("transition_seconds", Number(event.target.value))} />
                  </label>
                </>
              ) : null}
            </div>
            <label className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-800">
              <input className="h-4 w-4 accent-amber-500" type="checkbox" checked={hbOverlayEnabled} onChange={(event) => setHbOverlayEnabled(event.target.checked)} />
              HB - Overlay
              {tvLiveEvent?.enabled ? <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700">Evento activo</span> : null}
            </label>

            {!tvForm.overlay_playlist_enabled ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="grid gap-1">
                    <span className="text-[11px] font-bold text-slate-700">Posicion</span>
                    <Select
                      value={tvForm.overlay_position}
                      options={[
                        { value: "bottom", label: "Bottom" },
                        { value: "top", label: "Top" },
                        { value: "left", label: "Left" },
                        { value: "right", label: "Right" },
                        { value: "L", label: "Forma L" },
                      ]}
                      onChange={(value) => updateTvForm("overlay_position", value as TvOverlayPosition)}
                    />
                  </label>
                  {tvForm.overlay_position !== "L" ? (
                    <label className="grid gap-1">
                      <span className="text-[11px] font-bold text-slate-700">Tamano</span>
                      <Select
                        value={String(tvForm.overlay_size_percent)}
                        options={[{ value: "20", label: "20%" }, { value: "25", label: "25%" }]}
                        onChange={(value) => updateTvForm("overlay_size_percent", Number(value) === 20 ? 20 : 25)}
                      />
                    </label>
                  ) : null}
                </div>
                <label className="grid gap-1">
                  <span className="text-[11px] font-bold text-slate-700">Visibilidad</span>
                  <Select
                    value={tvForm.visibility_mode}
                    options={[{ value: "permanent", label: "Permanente" }, { value: "timed", label: "Por tiempos" }]}
                    onChange={(value) => updateTvForm("visibility_mode", value as TvOverlayVisibilityMode)}
                  />
                </label>
                {tvForm.overlay_position === "L" ? (
                  <div className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
                    <label className="grid min-w-0 gap-1">
                      <span className="text-[11px] font-bold text-slate-700">Left %</span>
                      <input className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={1} max={50} type="number" value={tvForm.overlay_left_percent} onChange={(event) => updateTvForm("overlay_left_percent", Number(event.target.value))} />
                    </label>
                    <label className="grid min-w-0 gap-1">
                      <span className="text-[11px] font-bold text-slate-700">Bottom %</span>
                      <input className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={1} max={50} type="number" value={tvForm.overlay_bottom_percent} onChange={(event) => updateTvForm("overlay_bottom_percent", Number(event.target.value))} />
                    </label>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">Items de playlist</span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500">{tvForm.overlay_playlist_items.length}</span>
                    <button
                      className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
                        isAddingPlaylistItem
                          ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                          : "border-blue-200 bg-white text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                      }`}
                      type="button"
                      onClick={() => {
                        setIsAddingPlaylistItem(true);
                        setStatusMessage("Elige una imagen o video de la galeria para agregarlo como nuevo item.");
                      }}
                    >
                      Agregar item
                    </button>
                  </div>
                </div>
                {tvForm.overlay_playlist_items.length ? (
                  <div className={`flex gap-2 pb-1 ${tvForm.overlay_playlist_items.length > 3 ? "overflow-x-auto" : "overflow-x-visible"}`}>
                    {tvForm.overlay_playlist_items.map((item, index) => (
                      <button
                        key={item.id}
                        className={`relative min-h-[82px] min-w-[78px] max-w-[78px] rounded-md border px-1.5 pb-2.5 pt-1.5 pr-2 text-left text-[10px] transition ${
                          selectedPlaylistItemId === item.id
                            ? "border-blue-300 bg-blue-50 text-blue-800 shadow-sm"
                            : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-white"
                        }`}
                        type="button"
                        onClick={() => {
                          setSelectedPlaylistItemId(item.id);
                          setIsAddingPlaylistItem(false);
                        }}
                      >
                        <span className="block text-[9px] font-black uppercase tracking-wide">#{index + 1}</span>
                        <span className="mt-0.5 block truncate font-bold" title={item.content_name || item.content_url}>
                          {item.content_name || item.content_url}
                        </span>
                        <span className="mt-1 grid gap-0.5 text-[9px] font-bold">
                          <span className="truncate rounded bg-slate-100 px-1 py-0.5">{item.position}</span>
                        </span>
                        <span className="absolute bottom-1 right-1 text-[9px] font-black leading-none text-slate-500">
                          {item.duration_seconds}s
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded border border-dashed border-slate-200 bg-white p-2 text-[11px] font-semibold text-slate-500">
                    Agrega imagenes o videos desde la galeria para armar la playlist.
                  </p>
                )}
                {selectedPlaylistItem ? (
                  <div className="grid gap-1.5 rounded-md border border-slate-200 bg-white p-1.5">
                    <div className="flex items-center justify-between gap-2 leading-none">
                      <span className="truncate text-[11px] font-bold text-slate-700">
                        Item #{selectedPlaylistItemIndex >= 0 ? selectedPlaylistItemIndex + 1 : 1}
                      </span>
                      <button
                        className="shrink-0 cursor-pointer rounded-md border border-red-200 bg-white px-2.5 py-1 text-[11px] font-bold text-red-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                        type="button"
                        onClick={() => removePlaylistItem(selectedPlaylistItem.id)}
                      >
                        Eliminar
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="grid gap-0.5">
                        <span className="text-[10px] font-bold text-slate-700">Posicion</span>
                        <Select
                          className="app-select-compact"
                          value={selectedPlaylistItem.position}
                          options={[
                            { value: "bottom", label: "Bottom" },
                            { value: "top", label: "Top" },
                            { value: "left", label: "Left" },
                            { value: "right", label: "Right" },
                            { value: "L", label: "Forma L" },
                          ]}
                          onChange={(value) => updatePlaylistItem(selectedPlaylistItem.id, { position: value as TvOverlayPosition })}
                        />
                      </label>
                      <label className="grid gap-0.5">
                        <span className="text-[10px] font-bold text-slate-700">Duracion</span>
                        <input className="w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium" min={1} type="number" value={selectedPlaylistItem.duration_seconds} onChange={(event) => updatePlaylistItem(selectedPlaylistItem.id, { duration_seconds: Number(event.target.value) })} />
                      </label>
                    </div>
                    {selectedPlaylistItem.position !== "L" ? (
                      <div className="grid gap-1.5">
                        <label className="grid gap-0.5">
                          <span className="text-[10px] font-bold text-slate-700">Tamano</span>
                          <Select
                            className="app-select-compact"
                            value={String(selectedPlaylistItem.overlay_size_percent)}
                            options={[{ value: "20", label: "20%" }, { value: "25", label: "25%" }]}
                            onChange={(value) => updatePlaylistItem(selectedPlaylistItem.id, { overlay_size_percent: Number(value) === 20 ? 20 : 25 })}
                          />
                        </label>
                      </div>
                    ) : null}
                    {selectedPlaylistItem.position === "L" ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="grid gap-0.5">
                          <span className="text-[10px] font-bold text-slate-700">Left %</span>
                          <input className="w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium" min={1} max={50} type="number" value={selectedPlaylistItem.overlay_left_percent} onChange={(event) => updatePlaylistItem(selectedPlaylistItem.id, { overlay_left_percent: Number(event.target.value) })} />
                        </label>
                        <label className="grid gap-0.5">
                          <span className="text-[10px] font-bold text-slate-700">Bottom %</span>
                          <input className="w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium" min={1} max={50} type="number" value={selectedPlaylistItem.overlay_bottom_percent} onChange={(event) => updatePlaylistItem(selectedPlaylistItem.id, { overlay_bottom_percent: Number(event.target.value) })} />
                        </label>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
            {!tvForm.overlay_playlist_enabled && tvForm.visibility_mode === "timed" ? (
              <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold text-slate-700">Visible</span>
                  <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={1} type="number" value={tvForm.visible_seconds} onChange={(event) => updateTvForm("visible_seconds", Number(event.target.value))} />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold text-slate-700">Oculto</span>
                  <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.hidden_seconds} onChange={(event) => updateTvForm("hidden_seconds", Number(event.target.value))} />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="truncate text-[11px] font-bold text-slate-700">Transicion</span>
                  <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.transition_seconds} onChange={(event) => updateTvForm("transition_seconds", Number(event.target.value))} />
                </label>
              </div>
            ) : null}
          </div>
          <div className={`grid ${hasTvLiveLocalChanges ? "grid-cols-2 gap-1.5" : "grid-cols-1 gap-2"}`}>
            <Button className={`w-full text-xs ${hasTvLiveLocalChanges ? "gap-1 px-2 py-1.5" : ""}`} variant="primary" onClick={onSaveDraft}>
              <MaterialIcon className={hasTvLiveLocalChanges ? "text-sm" : "text-base"}>save</MaterialIcon>
              Guardar borrador
            </Button>
            {hasTvLiveLocalChanges ? (
              <button
                className="inline-flex w-full items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                type="button"
                onClick={onDiscardLocalChanges}
              >
                <MaterialIcon className="text-sm">undo</MaterialIcon>
                Descartar cambios
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  );
}
