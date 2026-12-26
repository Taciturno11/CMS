import { MaterialIcon } from "../../../components/admin/adminShared";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import { getBusinessModelLabel, getModeLabel } from "../agentUi";
import type { UpdateDeviceTvConfigPayload, TvLivePlaylistItemPayload } from "../deviceApi";
import type { DeviceDetail, TvLiveEvent } from "../types";
import type { MediaItem } from "../../media/types";

type TvLivePublicationState = {
  label: string;
  className: string;
};

type TvLivePreviewPanelProps = {
  device: DeviceDetail;
  detectedScreensCount: number;
  mediaItems: MediaItem[];
  selectedPlaylistItem: TvLivePlaylistItemPayload | null;
  tvForm: UpdateDeviceTvConfigPayload;
  tvLiveEvent: TvLiveEvent | null;
  tvLivePublicationState: TvLivePublicationState;
  isTransmitting: boolean;
  getOverlayContentItem: () => MediaItem | undefined;
  onTransmit: () => void;
};

export default function TvLivePreviewPanel({
  device,
  detectedScreensCount,
  mediaItems,
  selectedPlaylistItem,
  tvForm,
  tvLiveEvent,
  tvLivePublicationState,
  isTransmitting,
  getOverlayContentItem,
  onTransmit,
}: TvLivePreviewPanelProps) {
  const eventContent = tvLiveEvent?.enabled && tvLiveEvent.content
    ? mediaItems.find((item) => item.url === tvLiveEvent.content?.source) ?? {
        url: tvLiveEvent.content.source,
        name: tvLiveEvent.content.source,
        type: tvLiveEvent.content.type,
        size: 0,
      }
    : null;

  return (
    <Card className="overflow-hidden bg-slate-100 p-0 shadow-sm">
      <div className="relative z-10 grid gap-2 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white">{getBusinessModelLabel(device.business_model)}</span>
          <span className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">{getModeLabel(device.mode)}</span>
          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-800">{detectedScreensCount} pantallas</span>
          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${tvLivePublicationState.className}`}>
            {tvLivePublicationState.label}
          </span>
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
          <div className="relative m-auto w-[850px] max-w-full aspect-video overflow-hidden rounded-lg bg-slate-950 shadow-[0_18px_38px_rgba(15,23,42,0.20)]">
            <div
              className="absolute grid place-items-center text-white"
              style={
                tvForm.overlay_enabled && tvForm.overlay_position === "L"
                  ? {
                      left: `${tvForm.overlay_left_percent}%`,
                      top: "0%",
                      width: `${100 - tvForm.overlay_left_percent}%`,
                      height: `${100 - tvForm.overlay_bottom_percent}%`,
                    }
                  : { inset: 0 }
              }
            >
              <div className="text-center">
                <MaterialIcon className="text-5xl text-slate-300">settings_input_hdmi</MaterialIcon>
                <p className="mt-2 text-lg font-semibold">TV Live</p>
                <p className="mt-1 text-sm text-slate-300">Configuracion del overlay en el panel derecho -&gt;</p>
              </div>
            </div>

            {tvForm.overlay_enabled ? (
              (() => {
                const playlistPreviewContent = selectedPlaylistItem
                  ? mediaItems.find((item) => item.url === selectedPlaylistItem.content_url) ?? {
                      url: selectedPlaylistItem.content_url,
                      name: selectedPlaylistItem.content_name,
                      type: selectedPlaylistItem.content_type,
                      size: 0,
                    }
                  : null;
                const overlayContent = tvForm.overlay_playlist_enabled ? playlistPreviewContent : getOverlayContentItem();
                const sizePct = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.overlay_size_percent ?? 20 : tvForm.overlay_size_percent;
                const leftPct = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.overlay_left_percent ?? 20 : tvForm.overlay_left_percent;
                const bottomPct = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.overlay_bottom_percent ?? 25 : tvForm.overlay_bottom_percent;
                const overlayPosition = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.position ?? "bottom" : tvForm.overlay_position;
                const commonClasses = "absolute z-10 overflow-hidden border-2 border-dashed border-blue-400/60 bg-blue-600/15 backdrop-blur-[2px] transition-all duration-200";
                const contentClasses = "h-full w-full object-cover opacity-80";

                if (overlayPosition === "bottom") {
                  return (
                    <div className={`${commonClasses} bottom-0 left-0 right-0`} style={{ height: `${sizePct}%` }}>
                      {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                      {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                      <span className="absolute left-2 top-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                    </div>
                  );
                }

                if (overlayPosition === "top") {
                  return (
                    <div className={`${commonClasses} left-0 right-0 top-0`} style={{ height: `${sizePct}%` }}>
                      {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                      {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                      <span className="absolute left-2 bottom-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                    </div>
                  );
                }

                if (overlayPosition === "left") {
                  return (
                    <div className={`${commonClasses} bottom-0 left-0 top-0`} style={{ width: `${sizePct}%` }}>
                      {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                      {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                      <span className="absolute right-1.5 top-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                    </div>
                  );
                }

                if (overlayPosition === "right") {
                  return (
                    <div className={`${commonClasses} bottom-0 right-0 top-0`} style={{ width: `${sizePct}%` }}>
                      {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                      {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                      <span className="absolute left-1.5 top-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                    </div>
                  );
                }

                if (overlayPosition === "L") {
                  const lClipPath = `polygon(0% 0%, ${leftPct}% 0%, ${leftPct}% ${100 - bottomPct}%, 100% ${100 - bottomPct}%, 100% 100%, 0% 100%)`;
                  const lOverlayClasses = "absolute inset-0 z-10 pointer-events-none overflow-hidden border-2 border-dashed border-blue-400/60 bg-blue-600/15 transition-all duration-200";

                  return (
                    <div className={lOverlayClasses} style={{ clipPath: lClipPath }}>
                      {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                      {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                      <span className="absolute left-2 top-1.5 z-10 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                    </div>
                  );
                }

                return null;
              })()
            ) : null}

            {eventContent ? (
              <div className="absolute inset-0 z-30 overflow-hidden bg-black">
                {eventContent.type === "image" ? (
                  <img className="h-full w-full object-contain" src={eventContent.url} alt="" />
                ) : null}
                {eventContent.type === "video" ? (
                  <video
                    key={eventContent.url}
                    className="h-full w-full object-contain"
                    src={eventContent.url}
                    muted
                    autoPlay
                    loop
                    playsInline
                  />
                ) : null}
                <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-black text-white shadow-lg">
                  <MaterialIcon className="text-sm">celebration</MaterialIcon>
                  HB - Evento en vivo
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  );
}
