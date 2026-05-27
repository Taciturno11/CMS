import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MaterialIcon, StatsCard, StatusBadge } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { deleteMedia, listMedia, uploadMedia } from "../../features/media/mediaApi";
import type { MediaItem } from "../../features/media/types";
import { usePagination } from "../../hooks/usePagination";

type MediaTypeFilter = "all" | "image" | "video";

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
  const navigate = useNavigate();
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [mediaSearch, setMediaSearch] = useState("");
  const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaTypeFilter>("all");
  const [mediaToDelete, setMediaToDelete] = useState<MediaItem | null>(null);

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

  const filteredMediaItems = useMemo(() => {
    const normalizedSearch = mediaSearch.trim().toLowerCase();
    return mediaItems.filter((item) => {
      if (mediaTypeFilter !== "all" && item.type !== mediaTypeFilter) return false;
      if (!normalizedSearch) return true;
      return [item.name, getFilenameFromUrl(item.url)].some((value) => value.toLowerCase().includes(normalizedSearch));
    });
  }, [mediaItems, mediaSearch, mediaTypeFilter]);
  const mediaPagination = usePagination(filteredMediaItems, [mediaSearch, mediaTypeFilter]);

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

    setStatusMessage("");
    setError("");
    const result = await deleteMedia(filename);
    if (!result.ok) {
      if (result.status === 409 || result.usageCount > 0) {
        setError("Este archivo esta asignado a una pantalla o agente. Retiralo de la gestion de contenido antes de eliminarlo.");
        return;
      }

      setError(result.message || "No se pudo eliminar el archivo.");
      return;
    }

    setStatusMessage("Contenido eliminado.");
    setMediaToDelete(null);
    await refresh();
  }

  return (
    <section className="grid gap-5">
      <input ref={uploadInputRef} className="hidden" type="file" accept="image/*,video/*" onChange={(event) => void handleUpload(event.target.files?.[0])} />

      {mediaToDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
          <div className="w-full max-w-[460px] rounded-lg border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
                <MaterialIcon className="text-xl">delete</MaterialIcon>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950">Eliminar contenido</h3>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  Se eliminara <span className="font-semibold text-slate-800">{mediaToDelete.name}</span> de la biblioteca multimedia.
                </p>
              </div>
            </div>

            <div className="px-5 py-4">
              <p className="rounded-md bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                Si este archivo esta asignado, no podra eliminarse hasta retirarlo de las pantallas.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <Button onClick={() => setMediaToDelete(null)}>Cancelar</Button>
              <Button variant="danger" onClick={() => void handleDelete(mediaToDelete)}>
                Eliminar archivo
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950">Biblioteca multimedia</h2>
          <p className="mt-1 text-sm text-slate-500">Sube imagenes o videos y asignalos desde Pantallas &gt; Gestionar contenido.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => navigate("/admin/screens")}>
            <MaterialIcon className="text-base">connected_tv</MaterialIcon>
            Ir a Pantallas
          </Button>
          <Button variant="primary" disabled={isUploading} onClick={() => uploadInputRef.current?.click()}>
            <MaterialIcon className="text-base">upload</MaterialIcon>
            {isUploading ? "Subiendo..." : "Subir contenido"}
          </Button>
        </div>
      </div>

      <Card className="border-blue-100 bg-blue-50/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700">Uso del contenido</p>
            <p className="mt-1 text-sm font-semibold text-slate-700">El contenido se asigna desde Pantallas &gt; Gestionar contenido, eligiendo el agente y sus salidas HDMI.</p>
          </div>
          <Button onClick={() => navigate("/admin/screens")}>
            <MaterialIcon className="text-base">arrow_forward</MaterialIcon>
            Gestionar por pantalla
          </Button>
        </div>
      </Card>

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
        <div className="grid gap-3 border-b border-slate-100 px-5 py-4 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Buscar archivo</span>
            <Input placeholder="Nombre de archivo" value={mediaSearch} onChange={(event) => setMediaSearch(event.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Tipo</span>
            <Select
              value={mediaTypeFilter}
              options={[
                { value: "all", label: "Todos" },
                { value: "image", label: "Imagenes" },
                { value: "video", label: "Videos" },
              ]}
              onChange={(value) => setMediaTypeFilter(value as MediaTypeFilter)}
            />
          </div>
          <Button className="justify-center" onClick={() => void refresh()}>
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
          ) : !isLoading && filteredMediaItems.length === 0 ? (
            <div className="grid min-h-56 place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center">
              <div>
                <MaterialIcon className="text-4xl text-slate-400">filter_alt_off</MaterialIcon>
                <p className="mt-2 font-semibold text-slate-950">Sin resultados</p>
                <p className="mt-1 text-sm text-slate-500">Cambia busqueda o filtro para ver otros archivos.</p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {mediaPagination.paginatedItems.map((item) => (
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
                      onClick={() => setMediaToDelete(item)}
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
        <div className="px-5 pb-5">
          <Pagination
            page={mediaPagination.page}
            pageSize={mediaPagination.pageSize}
            totalItems={mediaPagination.totalItems}
            totalPages={mediaPagination.totalPages}
            itemLabel="archivos"
            onPageChange={mediaPagination.setPage}
          />
        </div>
      </Card>
    </section>
  );
}

