import { useEffect, useRef, useState } from "react";
import { MaterialIcon } from "../../../components/admin/adminShared";
import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import type { TvLivePlaylistItemPayload } from "../deviceApi";
import type { TvLiveEvent } from "../types";
import type { MediaItem } from "../../media/types";

export type MediaGalleryTab = "favorites" | "images" | "videos" | "event";

type MediaGalleryPanelProps = {
  galleryTab: MediaGalleryTab;
  mediaItems: MediaItem[];
  favoriteMediaUrls: string[];
  hbOverlayEnabled: boolean;
  eventContentUrl: string;
  eventAudioUrl: string;
  eventCaptureVolume: number;
  eventMusicVolume: number;
  tvLiveEvent: TvLiveEvent | null;
  isEventSaving: boolean;
  isTvLivePlaylistMode: boolean;
  isAddingPlaylistItem: boolean;
  selectedPlaylistItem: TvLivePlaylistItemPayload | null;
  selectedTargetKey: string;
  selectedTargetLabel?: string;
  selectedContentUrl: string;
  playlistContentUrls: string[];
  onTabChange: (tab: MediaGalleryTab) => void;
  onToggleFavorite: (url: string) => void;
  onSelectMedia: (item: MediaItem) => void;
  onEventContentChange: (url: string) => void;
  onEventAudioChange: (url: string) => void;
  onEventCaptureVolumeChange: (value: number) => void;
  onEventMusicVolumeChange: (value: number) => void;
  onUploadEventContent: () => void;
  onUploadEventAudio: () => void;
  onLaunchEvent: () => void;
  onStopEvent: () => void;
};

const tabs: { key: MediaGalleryTab; label: string; icon: string }[] = [
  { key: "favorites", label: "Favoritos", icon: "star" },
  { key: "images", label: "Imagenes", icon: "image" },
  { key: "videos", label: "Videos", icon: "movie" },
];

export default function MediaGalleryPanel({
  galleryTab,
  mediaItems,
  favoriteMediaUrls,
  hbOverlayEnabled,
  eventContentUrl,
  eventAudioUrl,
  eventCaptureVolume,
  eventMusicVolume,
  tvLiveEvent,
  isEventSaving,
  isTvLivePlaylistMode,
  isAddingPlaylistItem,
  selectedPlaylistItem,
  selectedTargetKey,
  selectedTargetLabel,
  selectedContentUrl,
  playlistContentUrls,
  onTabChange,
  onToggleFavorite,
  onSelectMedia,
  onEventContentChange,
  onEventAudioChange,
  onEventCaptureVolumeChange,
  onEventMusicVolumeChange,
  onUploadEventContent,
  onUploadEventAudio,
  onLaunchEvent,
  onStopEvent,
}: MediaGalleryPanelProps) {
  const eventAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isEventAudioMuted, setIsEventAudioMuted] = useState(false);
  const visibleTabs = hbOverlayEnabled ? [...tabs, { key: "event" as const, label: "Evento", icon: "celebration" }] : tabs;
  const eventContentItems = mediaItems.filter((item) => item.type === "image" || item.type === "video");
  const eventAudioItems = mediaItems.filter((item) => item.type === "audio");
  const selectedEventContent = eventContentItems.find((item) => item.url === eventContentUrl) ?? null;
  const selectedEventAudio = eventAudioItems.find((item) => item.url === eventAudioUrl) ?? null;
  const activeItems = galleryTab === "favorites"
    ? mediaItems.filter((item) => favoriteMediaUrls.includes(item.url))
    : galleryTab === "images"
      ? mediaItems.filter((item) => item.type === "image")
      : galleryTab === "videos"
        ? mediaItems.filter((item) => item.type === "video")
        : [];

  useEffect(() => {
    const audio = eventAudioRef.current;
    if (!audio || !tvLiveEvent?.enabled || !selectedEventAudio) return;

    audio.play().catch(() => {
      // El navegador puede bloquear autoplay; el usuario puede reintentar con el boton de sonido.
    });
  }, [selectedEventAudio, tvLiveEvent?.enabled]);

  function handleToggleEventAudioMute() {
    const nextMuted = !isEventAudioMuted;
    setIsEventAudioMuted(nextMuted);

    const audio = eventAudioRef.current;
    if (!audio) return;
    audio.muted = nextMuted;
    if (!nextMuted && tvLiveEvent?.enabled) {
      void audio.play();
    }
  }

  return (
    <Card className="min-w-0 p-4 shadow-sm">
      <div className="mb-3 flex gap-1.5">
        {visibleTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
              galleryTab === tab.key
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            }`}
            onClick={() => onTabChange(tab.key)}
          >
            <MaterialIcon className="text-sm">{tab.icon}</MaterialIcon>
            {tab.label}
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
              {tab.key === "favorites"
                ? favoriteMediaUrls.length
                : tab.key === "event"
                  ? tvLiveEvent?.enabled
                    ? "ON"
                    : eventContentUrl
                      ? 1
                      : 0
                  : mediaItems.filter((item) => (tab.key === "images" ? item.type === "image" : item.type === "video")).length}
            </span>
          </button>
        ))}
      </div>

      {galleryTab === "event" ? (
        <div className="mx-auto max-w-6xl overflow-hidden rounded-xl border border-amber-200 bg-white shadow-[0_14px_30px_rgba(245,158,11,0.10)] lg:mx-6 xl:mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 bg-gradient-to-r from-amber-50 via-orange-50 to-white px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-500 text-white shadow-sm">
                <MaterialIcon className="text-lg">celebration</MaterialIcon>
              </span>
              <div>
                <h4 className="text-sm font-black text-slate-950">Evento temporal HB</h4>
                <p className="text-[11px] font-semibold text-slate-500">Capa fullscreen encima de TV Live. Lanzar y detener se publica al Agent al instante.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {selectedEventAudio && tvLiveEvent?.enabled ? (
                <audio ref={eventAudioRef} src={selectedEventAudio.url} autoPlay loop muted={isEventAudioMuted} />
              ) : null}
              {selectedEventAudio && tvLiveEvent?.enabled ? (
                <button
                  className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-emerald-200 bg-white text-emerald-700 transition hover:bg-emerald-50"
                  type="button"
                  onClick={handleToggleEventAudioMute}
                  title={isEventAudioMuted ? "Activar audio local" : "Mutear audio local"}
                >
                  <MaterialIcon className="text-sm">{isEventAudioMuted ? "volume_off" : "volume_up"}</MaterialIcon>
                </button>
              ) : null}
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black ${tvLiveEvent?.enabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                <span className={`h-2 w-2 rounded-full ${tvLiveEvent?.enabled ? "bg-emerald-500" : "bg-slate-400"}`} />
                {tvLiveEvent?.enabled ? "Evento en vivo" : "Listo para preparar"}
              </span>
            </div>
          </div>

          <div className="grid gap-3 p-3 xl:grid-cols-[minmax(0,1.05fr)_minmax(280px,0.95fr)]">
            <div className="grid gap-2.5">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 shadow-sm">
                <div className="relative aspect-[16/7]">
                  {selectedEventContent?.type === "image" ? (
                    <img className="h-full w-full object-contain" src={selectedEventContent.url} alt="" />
                  ) : null}
                  {selectedEventContent?.type === "video" ? (
                    <video
                      key={`${selectedEventContent.url}-${tvLiveEvent?.enabled ? "playing" : "preview"}`}
                      className="h-full w-full object-contain"
                      src={selectedEventContent.url}
                      muted
                      loop
                      playsInline
                      controls
                      autoPlay={Boolean(tvLiveEvent?.enabled)}
                    />
                  ) : null}
                  {!selectedEventContent ? (
                    <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_top,rgba(245,158,11,0.20),transparent_36%),#0f172a] text-center text-white">
                      <div className="max-w-xs px-6">
                        <MaterialIcon className="text-4xl text-amber-300">add_photo_alternate</MaterialIcon>
                        <p className="mt-2 text-sm font-black">Selecciona el contenido principal</p>
                        <p className="mt-1 text-xs font-semibold text-slate-300">Imagen o video que cubrirá toda la pantalla durante el evento.</p>
                      </div>
                    </div>
                  ) : null}
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-black text-white backdrop-blur">
                    Fullscreen
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-slate-900 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-white">{selectedEventContent?.name || "Sin contenido seleccionado"}</p>
                    <p className="text-[10px] font-semibold text-slate-400">{selectedEventContent ? (selectedEventContent.type === "video" ? "Video temporal" : "Imagen temporal") : "Requerido para lanzar"}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${selectedEventContent ? "bg-emerald-400/15 text-emerald-200" : "bg-amber-400/15 text-amber-200"}`}>
                    {selectedEventContent ? "Contenido listo" : "Pendiente"}
                  </span>
                </div>
              </div>

              <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-black uppercase tracking-[0.08em] text-slate-500">Contenido del evento</span>
                  <Select
                    value={eventContentUrl}
                    options={[
                      { value: "", label: "Seleccionar imagen o video" },
                      ...eventContentItems.map((item) => ({ value: item.url, label: item.name })),
                    ]}
                    onChange={onEventContentChange}
                  />
                </label>
                <button
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-black text-amber-700 transition hover:border-amber-300 hover:bg-amber-50"
                  type="button"
                  onClick={onUploadEventContent}
                >
                  <MaterialIcon className="text-sm">upload</MaterialIcon>
                  Subir
                </button>
              </div>
            </div>

            <div className="grid content-start gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-slate-900">Música del evento</p>
                    <p className="text-[11px] font-semibold text-slate-500">Opcional, solo una pista.</p>
                  </div>
                  <MaterialIcon className="text-amber-500">music_note</MaterialIcon>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <p className="truncate text-xs font-black text-slate-800">{selectedEventAudio?.name || "Sin música"}</p>
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">
                    {selectedEventAudio ? "Se enviará como audio del evento." : "El evento puede lanzarse sin audio."}
                  </p>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <Select
                    value={eventAudioUrl}
                    options={[
                      { value: "", label: "Sin musica" },
                      ...eventAudioItems.map((item) => ({ value: item.url, label: item.name })),
                    ]}
                    onChange={onEventAudioChange}
                  />
                  <button
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    type="button"
                    onClick={onUploadEventAudio}
                  >
                    <MaterialIcon className="text-sm">library_music</MaterialIcon>
                    Subir
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-slate-900">Mezcla de audio</p>
                    <p className="text-[11px] font-semibold text-slate-500">Controla TV Live vs música.</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-500">0-100</span>
                </div>
                <div className="grid gap-3">
                  <label className="grid gap-1.5">
                    <div className="flex items-center justify-between text-xs font-black text-slate-700">
                      <span>TV Live</span>
                      <span>{eventCaptureVolume}%</span>
                    </div>
                    <input
                      className="h-2 w-full cursor-pointer accent-amber-500"
                      min={0}
                      max={100}
                      type="range"
                      value={eventCaptureVolume}
                      onChange={(event) => onEventCaptureVolumeChange(Number(event.target.value))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <div className="flex items-center justify-between text-xs font-black text-slate-700">
                      <span>Música</span>
                      <span>{eventMusicVolume}%</span>
                    </div>
                    <input
                      className="h-2 w-full cursor-pointer accent-amber-500"
                      min={0}
                      max={100}
                      type="range"
                      value={eventMusicVolume}
                      onChange={(event) => onEventMusicVolumeChange(Number(event.target.value))}
                    />
                  </label>
                </div>
              </div>

              <button
                className={`group inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-black text-white shadow-lg transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  tvLiveEvent?.enabled
                    ? "bg-red-600 shadow-red-600/20 hover:bg-red-700"
                    : "bg-gradient-to-r from-amber-500 to-orange-500 shadow-amber-500/25 hover:from-amber-600 hover:to-orange-600"
                }`}
                type="button"
                disabled={isEventSaving}
                onClick={tvLiveEvent?.enabled ? onStopEvent : onLaunchEvent}
              >
                <MaterialIcon className="text-xl transition group-hover:scale-110">{tvLiveEvent?.enabled ? "stop_circle" : "rocket_launch"}</MaterialIcon>
                <span>{tvLiveEvent?.enabled ? "Detener Evento" : "Lanzar Evento"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : !activeItems.length ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500">
          No hay contenido en {galleryTab === "favorites" ? "favoritos" : galleryTab === "images" ? "imagenes" : "videos"}.
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {activeItems.map((item) => {
            const isAssigned = isTvLivePlaylistMode ? playlistContentUrls.includes(item.url) : Boolean(selectedTargetKey && selectedContentUrl === item.url);
            const isFavorite = galleryTab !== "favorites" && favoriteMediaUrls.includes(item.url);
            const actionLabel = isTvLivePlaylistMode
              ? isAssigned
                ? "En playlist"
                : isAddingPlaylistItem || !selectedPlaylistItem
                  ? "Agregar"
                  : "Reemplazar"
              : isAssigned
                ? selectedTargetLabel || "Asignado"
                : "Elegir";

            return (
              <article
                key={`${galleryTab}-${item.url}`}
                className={`group w-52 shrink-0 overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:border-blue-300 hover:shadow-md ${
                  isAssigned ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
                }`}
              >
                <button className="block w-full text-left" type="button" onClick={() => onSelectMedia(item)}>
                  <div className="aspect-video overflow-hidden bg-slate-900">
                    {item.type === "image" ? <img className="h-full w-full object-cover transition group-hover:scale-[1.02]" src={item.url} alt="" /> : null}
                    {item.type === "video" ? <video className="h-full w-full object-cover" src={item.url} muted loop playsInline /> : null}
                  </div>
                  <div className="flex items-center justify-between gap-1 p-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{item.name}</p>
                      <p className="mt-0.5 text-[10px] font-medium text-slate-500">{item.type === "video" ? "Video" : "Imagen"}</p>
                    </div>
                    {galleryTab !== "favorites" ? (
                      <button
                        type="button"
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs transition ${
                          isFavorite ? "text-amber-500" : "text-slate-300 hover:text-amber-400"
                        }`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleFavorite(item.url);
                        }}
                        title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
                      >
                        <MaterialIcon className="text-sm">{isFavorite ? "star" : "star_border"}</MaterialIcon>
                      </button>
                    ) : null}
                  </div>
                </button>
                <div className="border-t border-slate-100 px-2 py-1">
                  <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${isAssigned ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500"}`}>
                    {actionLabel}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Card>
  );
}
