import { useEffect, useMemo, useRef, useState } from "react";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { deleteMedia, listMedia, uploadMedia } from "../../features/media/mediaApi";
import type { MediaItem } from "../../features/media/types";

function getFilenameFromUrl(url: string) {
  return decodeURIComponent(url.split("/").filter(Boolean).pop() || url);
}

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function getUploadKind(file: File) {
  if (file.type.startsWith("image/")) return "imagen";
  if (file.type.startsWith("video/")) return "video";
  return "archivo";
}

export default function ContentPage() {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  async function refresh() {
    setIsLoading(true);
    setError("");
    try {
      setMediaItems(await listMedia());
    } catch {
      setError("No se pudo cargar la biblioteca multimedia.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const totals = useMemo(() => {
    const images = mediaItems.filter((item) => item.type === "image").length;
    const videos = mediaItems.filter((item) => item.type === "video").length;
    const storage = mediaItems.reduce((sum, item) => sum + item.size, 0);
    return { total: mediaItems.length, images, videos, storage };
  }, [mediaItems]);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setIsUploading(true);
    setStatusMessage("");
    setError("");

    const uploaded = await uploadMedia(file);
    if (!uploaded) {
      setError(`No se pudo subir el ${getUploadKind(file)}.`);
      setIsUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = "";
      return;
    }

    setStatusMessage("Contenido subido correctamente.");
    if (uploadInputRef.current) uploadInputRef.current.value = "";
    await refresh();
    setIsUploading(false);
  }

  async function handleDelete(item: MediaItem) {
    const filename = getFilenameFromUrl(item.url);
    const confirmed = window.confirm(`Eliminar "${item.name}" de la biblioteca?`);
    if (!confirmed) return;

    setStatusMessage("");
    setError("");
    const deleted = await deleteMedia(filename);
    if (!deleted) {
      setError("No se pudo eliminar el archivo.");
      return;
    }

    setStatusMessage("Contenido eliminado.");
    await refresh();
  }

  return (
    <section className="grid gap-5">
      <input ref={uploadInputRef} className="hidden" type="file" accept="image/*,video/*" onChange={(event) => void handleUpload(event.target.files?.[0])} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">Contenido</h2>
          <p className="mt-1 text-sm text-slate-500">Biblioteca multimedia real del CMS para imagenes y videos.</p>
        </div>
        <Button variant="primary" disabled={isUploading} onClick={() => uploadInputRef.current?.click()}>
          <MaterialIcon className="text-base">upload</MaterialIcon>
          {isUploading ? "Subiendo..." : "Subir contenido"}
        </Button>
      </div>

      {statusMessage ? <p className="text-sm font-semibold text-slate-600">{statusMessage}</p> : null}
      {error ? <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p> : null}
      {isLoading ? <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-500 shadow-sm">Cargando biblioteca multimedia...</p> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Archivos" value={totals.total} supporting="Total en biblioteca" icon="perm_media" tone="blue" />
        <StatsCard label="Imagenes" value={totals.images} supporting="Formatos visuales" icon="image" tone="sky" />
        <StatsCard label="Videos" value={totals.videos} supporting="Contenido audiovisual" icon="movie" tone="emerald" />
        <StatsCard label="Almacenamiento" value={formatBytes(totals.storage)} supporting="Uso aproximado" icon="folder" tone="amber" />
      </div>

      <Card className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Biblioteca</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Archivos multimedia</h2>
          </div>
          <Button onClick={() => void refresh()}>
            <MaterialIcon className="text-base">refresh</MaterialIcon>
            Actualizar
          </Button>
        </div>

        <div className="p-5">
          {!isLoading && mediaItems.length === 0 ? (
            <div className="grid min-h-56 place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center">
              <div>
                <MaterialIcon className="text-4xl text-slate-400">perm_media</MaterialIcon>
                <p className="mt-2 font-semibold text-slate-950">Sin contenido multimedia</p>
                <p className="mt-1 text-sm text-slate-500">Sube una imagen o video para empezar la biblioteca.</p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {mediaItems.map((item) => (
                <article key={item.url} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                  <div className="aspect-video overflow-hidden bg-slate-950">
                    {item.type === "image" ? (
                      <img className="h-full w-full object-cover" src={item.url} alt={item.name} />
                    ) : (
                      <div className="grid h-full place-items-center">
                        <video className="h-full w-full object-cover" src={item.url} muted preload="metadata" />
                      </div>
                    )}
                  </div>

                  <div className="grid gap-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-950" title={item.name}>
                          {item.name}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500">{getFilenameFromUrl(item.url)}</p>
                      </div>
                      <StatusBadge tone={item.type === "video" ? "dark" : "success"}>{item.type === "video" ? "Video" : "Imagen"}</StatusBadge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="rounded-md bg-slate-50 p-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Tamano</p>
                        <p className="mt-1 font-semibold text-slate-800">{formatBytes(item.size)}</p>
                      </div>
                      <div className="rounded-md bg-slate-50 p-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">URL</p>
                        <a className="mt-1 block truncate font-semibold text-blue-700 hover:text-blue-800" href={item.url} target="_blank" rel="noreferrer">
                          Ver archivo
                        </a>
                      </div>
                    </div>

                    <button
                      className="inline-flex items-center justify-center gap-2 rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                      type="button"
                      onClick={() => void handleDelete(item)}
                    >
                      <MaterialIcon className="text-base">delete</MaterialIcon>
                      Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </Card>
    </section>
  );
}
