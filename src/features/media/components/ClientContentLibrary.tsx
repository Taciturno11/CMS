import { useEffect, useRef, useState } from "react";
import { MaterialIcon } from "../../../components/admin/adminShared";
import { listMedia, uploadMedia, deleteMedia } from "../mediaApi";
import type { MediaItem } from "../types";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ClientContentLibrary() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setLoading(true);
      setError(null);
      const data = await listMedia();
      setItems(data);
    } catch {
      setError("Error al cargar la biblioteca.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const result = await uploadMedia(file);
      if (result) {
        setItems((prev) => [...prev, result]);
      }
    } catch {
      setError("Error al subir archivo.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handleDelete(name: string) {
    if (!confirm(`Eliminar "${name}"?`)) return;

    const result = await deleteMedia(name);
    if (result.ok) {
      setItems((prev) => prev.filter((item) => item.name !== name));
    } else {
      setError(result.message);
    }
  }

  if (loading) return <p className="text-sm text-slate-500">Cargando biblioteca...</p>;

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Biblioteca de contenido</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Mis archivos</h2>
        </div>
        <button
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <MaterialIcon className="text-base">{uploading ? "hourglass_top" : "add"}</MaterialIcon>
          {uploading ? "Subiendo..." : "Subir archivo"}
        </button>
        <input ref={fileInputRef} className="hidden" type="file" accept="image/*,video/*" onChange={handleUpload} />
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {items.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
          No hay archivos todavia. Sube tu primer imagen o video.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <article key={item.name} className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="aspect-[16/9] overflow-hidden bg-slate-100">
                {item.type === "video" ? (
                  <video className="h-full w-full object-cover" src={item.url} muted preload="metadata" />
                ) : (
                  <img className="h-full w-full object-cover" src={item.url} alt={item.name} loading="lazy" />
                )}
                {item.type === "video" && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/50 text-white">
                      <MaterialIcon>play_arrow</MaterialIcon>
                    </span>
                  </div>
                )}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-medium text-slate-950" title={item.name}>{item.name}</p>
                <p className="mt-1 text-xs text-slate-400">{item.type === "video" ? "Video" : "Imagen"} &middot; {formatSize(item.size)}</p>
              </div>
              <button
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-red-600 text-white opacity-0 shadow transition hover:bg-red-700 group-hover:opacity-100"
                type="button"
                title="Eliminar"
                onClick={() => handleDelete(item.name)}
              >
                <MaterialIcon className="text-sm">close</MaterialIcon>
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
