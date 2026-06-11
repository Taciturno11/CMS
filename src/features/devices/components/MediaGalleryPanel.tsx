import { MaterialIcon } from "../../../components/admin/adminShared";
import Card from "../../../components/ui/Card";
import type { TvLivePlaylistItemPayload } from "../deviceApi";
import type { MediaItem } from "../../media/types";

export type MediaGalleryTab = "favorites" | "images" | "videos";

type MediaGalleryPanelProps = {
  galleryTab: MediaGalleryTab;
  mediaItems: MediaItem[];
  favoriteMediaUrls: string[];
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
}: MediaGalleryPanelProps) {
  const activeItems = galleryTab === "favorites"
    ? mediaItems.filter((item) => favoriteMediaUrls.includes(item.url))
    : galleryTab === "images"
      ? mediaItems.filter((item) => item.type === "image")
      : mediaItems.filter((item) => item.type === "video");

  return (
    <Card className="min-w-0 p-4 shadow-sm">
      <div className="mb-3 flex gap-1.5">
        {tabs.map((tab) => (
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
                : mediaItems.filter((item) => (tab.key === "images" ? item.type === "image" : item.type === "video")).length}
            </span>
          </button>
        ))}
      </div>

      {!activeItems.length ? (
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
