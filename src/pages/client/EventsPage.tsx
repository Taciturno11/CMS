import { useEffect, useMemo, useRef, useState } from "react";
import { MaterialIcon } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Select from "../../components/ui/Select";
import Toast from "../../components/ui/Toast";
import { listMyDevices } from "../../features/devices/deviceApi";
import {
  getOperatorEvent,
  launchOperatorEvent,
  saveOperatorEvent,
  stopOperatorEvent,
  uploadOperatorEventMedia,
} from "../../features/devices/eventOperatorApi";
import type { Device, TvLiveEvent } from "../../features/devices/types";
import { listLocations, type Location } from "../../features/locations/locationApi";

function isOnline(lastSeenAt: string | null) {
  return Boolean(lastSeenAt && Date.now() - new Date(lastSeenAt).getTime() < 2 * 60 * 1000);
}

export default function EventsPage() {
  const visualInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [event, setEvent] = useState<TvLiveEvent | null>(null);
  const [contentSource, setContentSource] = useState("");
  const [contentType, setContentType] = useState<"image" | "video">("image");
  const [audioSource, setAudioSource] = useState("");
  const [captureVolume, setCaptureVolume] = useState(20);
  const [musicVolume, setMusicVolume] = useState(100);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");

  const visibleDevices = useMemo(
    () => devices.filter((device) => device.location_id === selectedLocationId),
    [devices, selectedLocationId],
  );
  const selectedDevice = devices.find((device) => device.device_id === selectedDeviceId) ?? null;

  useEffect(() => {
    async function loadScope() {
      try {
        const [nextLocations, nextDevices] = await Promise.all([listLocations(), listMyDevices()]);
        setLocations(nextLocations);
        setDevices(nextDevices);
        const firstLocation = nextLocations[0]?.id ?? "";
        setSelectedLocationId(firstLocation);
        setSelectedDeviceId(nextDevices.find((device) => device.location_id === firstLocation)?.device_id ?? "");
      } catch {
        setMessage("No se pudo cargar el alcance asignado.");
      } finally {
        setIsLoading(false);
      }
    }
    void loadScope();
  }, []);

  useEffect(() => {
    if (!selectedDeviceId) {
      setEvent(null);
      return;
    }
    getOperatorEvent(selectedDeviceId)
      .then((nextEvent) => {
        setEvent(nextEvent);
        setContentSource(nextEvent.content?.source ?? "");
        setContentType(nextEvent.content?.type ?? "image");
        setAudioSource(nextEvent.audio?.source ?? "");
        setCaptureVolume(nextEvent.audio?.capture_volume ?? 20);
        setMusicVolume(nextEvent.audio?.music_volume ?? 100);
      })
      .catch((error: Error & { status?: number }) => {
        if (error.status === 403) {
          setSelectedDeviceId("");
          setMessage("Ya no tienes acceso a este dispositivo.");
        } else {
          setMessage(error.message);
        }
      });
  }, [selectedDeviceId]);

  function payload() {
    return {
      content: contentSource ? { type: contentType, source: contentSource, fit: "contain" as const } : null,
      audio: audioSource ? { source: audioSource, capture_volume: captureVolume, music_volume: musicVolume } : null,
    };
  }

  async function upload(file: File | undefined, kind: "visual" | "audio") {
    if (!file || !selectedDeviceId) return;
    setIsSaving(true);
    try {
      const uploaded = await uploadOperatorEventMedia(selectedDeviceId, file);
      if (kind === "visual") {
        if (uploaded.type !== "image" && uploaded.type !== "video") throw new Error("Selecciona una imagen o video.");
        setContentSource(uploaded.url);
        setContentType(uploaded.type);
        setEvent(await saveOperatorEvent(selectedDeviceId, {
          content: { type: uploaded.type, source: uploaded.url, fit: "contain" },
          audio: audioSource ? { source: audioSource, capture_volume: captureVolume, music_volume: musicVolume } : null,
        }));
      } else {
        if (uploaded.type !== "audio") throw new Error("Selecciona un archivo de audio.");
        setAudioSource(uploaded.url);
        setEvent(await saveOperatorEvent(selectedDeviceId, {
          content: contentSource ? { type: contentType, source: contentSource, fit: "contain" } : null,
          audio: { source: uploaded.url, capture_volume: captureVolume, music_volume: musicVolume },
        }));
      }
      setMessage("Archivo preparado para el evento.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo subir el archivo.");
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleEvent() {
    if (!selectedDeviceId) return;
    if (!event?.enabled && !contentSource) {
      setMessage("Selecciona una imagen o video para lanzar el evento.");
      return;
    }
    setIsSaving(true);
    try {
      const nextEvent = event?.enabled
        ? await stopOperatorEvent(selectedDeviceId, payload())
        : await launchOperatorEvent(selectedDeviceId, payload());
      setEvent(nextEvent);
      setMessage(nextEvent.enabled ? "Evento lanzado." : "Evento detenido.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo actualizar el evento.");
    } finally {
      setIsSaving(false);
    }
  }

  async function saveSettings() {
    if (!selectedDeviceId) return;
    setIsSaving(true);
    try {
      setEvent(await saveOperatorEvent(selectedDeviceId, payload()));
      setMessage("Configuración del evento guardada.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo guardar la configuración.");
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <Card>Cargando eventos asignados...</Card>;

  return (
    <section className="mx-auto grid max-w-6xl gap-4">
      <input ref={visualInputRef} className="hidden" type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" onChange={(e) => void upload(e.target.files?.[0], "visual")} />
      <input ref={audioInputRef} className="hidden" type="file" accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4" onChange={(e) => void upload(e.target.files?.[0], "audio")} />
      {message ? <Toast message={message} tone={message.includes("No ") || message.includes("acceso") ? "error" : "success"} onClose={() => setMessage("")} /> : null}

      <div>
        <h1 className="text-2xl font-black text-slate-950">Eventos TV Live</h1>
        <p className="mt-1 text-sm text-slate-500">Lanza o detén eventos temporales únicamente en tus sedes asignadas.</p>
      </div>

      <Card className="grid gap-3 md:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="text-xs font-bold text-slate-600">Sede asignada</span>
          <Select value={selectedLocationId} options={locations.map((location) => ({ value: location.id, label: location.name }))} onChange={(value) => {
            setSelectedLocationId(value);
            setSelectedDeviceId(devices.find((device) => device.location_id === value)?.device_id ?? "");
          }} />
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs font-bold text-slate-600">Dispositivo TV Live</span>
          <Select value={selectedDeviceId} options={visibleDevices.map((device) => ({ value: device.device_id, label: device.player_id || device.enrollment_code }))} onChange={setSelectedDeviceId} />
        </label>
      </Card>

      {!locations.length ? (
        <Card className="border-dashed text-center">No tienes sedes asignadas.</Card>
      ) : !visibleDevices.length ? (
        <Card className="border-dashed text-center">Esta sede no tiene dispositivos TV Live disponibles.</Card>
      ) : selectedDevice ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <p className="font-black text-slate-950">{selectedDevice.player_id || selectedDevice.enrollment_code}</p>
                <p className="text-xs text-slate-500">{isOnline(selectedDevice.last_seen_at) ? "Online" : "Offline"}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-black ${event?.enabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                {event?.enabled ? "Evento activo" : "Evento detenido"}
              </span>
            </div>
            <div className="aspect-video bg-slate-950">
              {contentSource && contentType === "image" ? <img className="h-full w-full object-contain" src={contentSource} alt="" /> : null}
              {contentSource && contentType === "video" ? <video className="h-full w-full object-contain" src={contentSource} muted autoPlay={Boolean(event?.enabled)} loop controls playsInline /> : null}
              {!contentSource ? <div className="grid h-full place-items-center text-center text-slate-300"><div><MaterialIcon className="text-5xl">celebration</MaterialIcon><p className="mt-2 font-bold">Selecciona contenido para el evento</p></div></div> : null}
            </div>
          </Card>

          <Card className="grid content-start gap-4">
            <div className="grid gap-2">
              <p className="text-sm font-black text-slate-900">Contenido visual</p>
              <Button onClick={() => visualInputRef.current?.click()}><MaterialIcon>upload</MaterialIcon>{contentSource ? "Cambiar imagen/video" : "Subir imagen/video"}</Button>
              {contentSource ? <p className="truncate text-xs text-slate-500">{contentSource.split("/").pop()}</p> : null}
            </div>
            <div className="grid gap-2">
              <p className="text-sm font-black text-slate-900">Música opcional</p>
              <Button onClick={() => audioInputRef.current?.click()}><MaterialIcon>music_note</MaterialIcon>{audioSource ? "Cambiar música" : "Subir música"}</Button>
              {audioSource ? <p className="truncate text-xs text-slate-500">{audioSource.split("/").pop()}</p> : null}
            </div>
            <label className="grid gap-1"><span className="flex justify-between text-xs font-bold"><span>TV Live</span><span>{captureVolume}%</span></span><input type="range" min={0} max={100} value={captureVolume} onChange={(e) => setCaptureVolume(Number(e.target.value))} /></label>
            <label className="grid gap-1"><span className="flex justify-between text-xs font-bold"><span>Música</span><span>{musicVolume}%</span></span><input type="range" min={0} max={100} value={musicVolume} onChange={(e) => setMusicVolume(Number(e.target.value))} /></label>
            <div className="grid grid-cols-2 gap-2">
              <Button className="justify-center" disabled={isSaving} onClick={() => void saveSettings()}>
                <MaterialIcon>save</MaterialIcon>
                Guardar ajustes
              </Button>
              <Button className="justify-center py-3" variant="primary" disabled={isSaving} onClick={() => void toggleEvent()}>
                <MaterialIcon>{event?.enabled ? "stop_circle" : "rocket_launch"}</MaterialIcon>
                {event?.enabled ? "Detener Evento" : "Lanzar Evento"}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </section>
  );
}
