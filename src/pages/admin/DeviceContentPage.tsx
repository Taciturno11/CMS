import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MaterialIcon } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Select from "../../components/ui/Select";
import { getDevice, updateDeviceContent, updateDeviceScreen, updateDeviceScreensLayout, updateDeviceTvConfig } from "../../features/devices/deviceApi";
import type { DeviceDetail, DeviceScreen, TvOverlayPosition, TvOverlayVisibilityMode } from "../../features/devices/types";
import { listMedia, uploadMedia } from "../../features/media/mediaApi";
import type { MediaItem } from "../../features/media/types";

type TvFormState = {
  input_source: string;
  input_width: number;
  input_height: number;
  input_framerate: number;
  overlay_enabled: boolean;
  overlay_position: TvOverlayPosition;
  overlay_size_percent: 20 | 25;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  visibility_mode: TvOverlayVisibilityMode;
  visible_seconds: number;
  hidden_seconds: number;
  transition_seconds: number;
};

const defaultTvForm: TvFormState = {
  input_source: "hdmi_capture_1",
  input_width: 1280,
  input_height: 720,
  input_framerate: 30,
  overlay_enabled: false,
  overlay_position: "bottom",
  overlay_size_percent: 25,
  overlay_left_percent: 20,
  overlay_bottom_percent: 25,
  visibility_mode: "permanent",
  visible_seconds: 120,
  hidden_seconds: 30,
  transition_seconds: 1,
};

type DraftScreenLayout = Record<string, { x: number; y: number }>;
type DragState = {
  outputName: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  workspaceWidth: number;
  workspaceHeight: number;
};

function getContentTargetLabels(device: DeviceDetail) {
  if (device.mode === "videowall") {
    return [{ key: "videowall", label: "Videowall" }];
  }

  if (device.mode === "tv_live") {
    return [{ key: "overlay", label: "Overlay" }];
  }

  return device.screens.filter((screen) => screen.is_detected !== false).map((screen) => ({ key: screen.output_name, label: screen.output_name }));
}

function getDetectedScreens(device: DeviceDetail) {
  return device.screens.filter((screen) => screen.is_detected !== false);
}

function getBoardBounds(screens: DeviceScreen[]) {
  if (!screens.length) return { minX: 0, minY: 0, width: 1920, height: 1080 };
  const minX = Math.min(...screens.map((screen) => screen.x));
  const minY = Math.min(...screens.map((screen) => screen.y));
  const maxX = Math.max(...screens.map((screen) => screen.x + screen.width));
  const maxY = Math.max(...screens.map((screen) => screen.y + screen.height));

  return {
    minX,
    minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function getWorkspaceSize(screens: DeviceScreen[]) {
  if (!screens.length) return { width: 1920, height: 1080 };

  const maxScreenWidth = Math.max(...screens.map((screen) => screen.width), 1920);
  const maxScreenHeight = Math.max(...screens.map((screen) => screen.height), 1080);
  const bounds = getBoardBounds(screens);
  const freeSlots = Math.max(3, screens.length + 2);
  const originX = maxScreenWidth * Math.max(1, screens.length - 1);
  const originY = maxScreenHeight * Math.max(1, screens.length - 1);

  return {
    originX,
    originY,
    width: Math.max(bounds.width + originX * 2, maxScreenWidth * freeSlots),
    height: Math.max(bounds.height + originY * 2, maxScreenHeight * freeSlots),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function formatDate(value: string | null) {
  if (!value) return "Sin registro";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function snapScreenPosition(screen: DeviceScreen, screens: DeviceScreen[]) {
  const otherScreens = screens.filter((item) => item.output_name !== screen.output_name);
  if (!otherScreens.length) return { x: 0, y: 0 };

  const candidates = otherScreens.flatMap((target) => [
    { x: target.x + target.width, y: target.y },
    { x: target.x - screen.width, y: target.y },
    { x: target.x, y: target.y + target.height },
    { x: target.x, y: target.y - screen.height },
  ]);

  return candidates.reduce((closest, candidate) => {
    const closestDistance = Math.hypot(screen.x - closest.x, screen.y - closest.y);
    const candidateDistance = Math.hypot(screen.x - candidate.x, screen.y - candidate.y);
    return candidateDistance < closestDistance ? candidate : closest;
  }, candidates[0]);
}

function getBlockedStateCopy(device: DeviceDetail) {
  const detectedScreens = getDetectedScreens(device);

  if (device.state === "provisioning") {
    return {
      icon: "link",
      title: "Agente pendiente de vinculacion",
      description: "Este agente aun no esta asociado a un cliente y una sede. Vinculalo antes de gestionar contenido.",
      badge: "Pendiente",
      tone: "amber",
    };
  }

  if (device.state === "ready" && detectedScreens.length === 0) {
    return {
      icon: "tv_off",
      title: "Inconsistencia detectada",
      description: "Este agente esta marcado como listo, pero no tiene pantallas detectadas. No se puede gestionar contenido hasta corregir el estado.",
      badge: "Listo sin pantallas",
      tone: "amber",
    };
  }

  if (device.state === "identify_screens" && detectedScreens.length === 0) {
    return {
      icon: "settings_input_hdmi",
      title: "Esperando pantallas detectadas",
      description: "El agente ya esta vinculado, pero aun no reporta salidas HDMI. Revisa que el Android Box este conectado y que el Agent este ejecutandose.",
      badge: "Esperando reporte HDMI",
      tone: "sky",
    };
  }

  return {
    icon: "settings_input_hdmi",
    title: "Falta confirmar pantallas",
    description: "Este agente ya reporto pantallas, pero aun no fue confirmado como listo. Confirma el agente para habilitar la gestion de contenido.",
    badge: "Pantallas detectadas",
    tone: "sky",
  };
}

export default function DeviceContentPage() {
  const navigate = useNavigate();
  const { deviceId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const boardRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [device, setDevice] = useState<DeviceDetail | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [selectedTargetKey, setSelectedTargetKey] = useState("");
  const [draftContentByTarget, setDraftContentByTarget] = useState<Record<string, string>>({});
  const [draftScreenLayout, setDraftScreenLayout] = useState<DraftScreenLayout>({});
  const [favoriteMediaUrls, setFavoriteMediaUrls] = useState<string[]>([]);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [tvForm, setTvForm] = useState<TvFormState>(defaultTvForm);
  const [statusMessage, setStatusMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const decodedDeviceId = decodeURIComponent(deviceId);
  const returnToScreens = searchParams.get("from") === "screens";
  const screensPath = `/admin/screens?deviceId=${encodeURIComponent(decodedDeviceId)}`;
  const detectedScreens = useMemo(() => (device ? getDetectedScreens(device) : []), [device]);
  const missingScreens = useMemo(() => device?.screens.filter((screen) => screen.is_detected === false) ?? [], [device]);
  const bounds = useMemo(() => getBoardBounds(detectedScreens), [detectedScreens]);
  const contentTargets = useMemo(() => (device ? getContentTargetLabels(device) : []), [device]);
  const missingScreensWithContent = useMemo(() => {
    if (!device) return [];
    const assignedTargets = new Set(device.content_assignments.map((assignment) => assignment.target_key));
    return missingScreens.filter((screen) => assignedTargets.has(screen.output_name));
  }, [device, missingScreens]);
  const configuredCapture = useMemo(() => {
    if (!device?.tv_config?.input_source) return null;
    return device.capture_devices.find((captureDevice) => captureDevice.capture_id === device.tv_config?.input_source) ?? null;
  }, [device]);
  async function refresh() {
    if (!decodedDeviceId) return;
    setIsLoading(true);
    const [nextDevice, nextMedia] = await Promise.all([getDevice(decodedDeviceId), listMedia()]);
      setDevice(nextDevice);
      setMediaItems(nextMedia);
    setIsLoading(false);
  }

  useEffect(() => {
    void refresh();
  }, [decodedDeviceId]);

  useEffect(() => {
    if (!device?.tv_config) {
      setTvForm(defaultTvForm);
      return;
    }

    setTvForm({
      input_source: device.tv_config.input_source,
      input_width: device.tv_config.input_width,
      input_height: device.tv_config.input_height,
      input_framerate: device.tv_config.input_framerate,
      overlay_enabled: device.tv_config.overlay_enabled,
      overlay_position: device.tv_config.overlay_position,
      overlay_size_percent: device.tv_config.overlay_size_percent === 20 ? 20 : 25,
      overlay_left_percent: device.tv_config.overlay_left_percent,
      overlay_bottom_percent: device.tv_config.overlay_bottom_percent,
      visibility_mode: device.tv_config.visibility_mode,
      visible_seconds: device.tv_config.visible_seconds,
      hidden_seconds: device.tv_config.hidden_seconds,
      transition_seconds: device.tv_config.transition_seconds,
    });
  }, [device?.tv_config]);

  useEffect(() => {
    if (!contentTargets.length) {
      setSelectedTargetKey("");
      return;
    }

    setSelectedTargetKey((current) => {
      if (current && contentTargets.some((target) => target.key === current)) return current;
      return contentTargets[0].key;
    });
  }, [contentTargets]);

  useEffect(() => {
    if (!device) {
      setDraftContentByTarget({});
      setDraftScreenLayout({});
      return;
    }

    setDraftContentByTarget(
      device.content_assignments.reduce<Record<string, string>>((result, assignment) => {
        result[assignment.target_key] = assignment.content_url;
        return result;
      }, {}),
    );
    setDraftScreenLayout(
      device.screens.reduce<DraftScreenLayout>((result, screen) => {
        result[screen.output_name] = { x: screen.x, y: screen.y };
        return result;
      }, {}),
    );
  }, [device?.device_id, device?.content_assignments, device?.screens]);

  const layoutScreens = useMemo(() => {
    if (!device) return [];
    return detectedScreens
      .map((screen) => ({
        ...screen,
        x: draftScreenLayout[screen.output_name]?.x ?? screen.x,
        y: draftScreenLayout[screen.output_name]?.y ?? screen.y,
      }))
      .sort((first, second) => first.y - second.y || first.x - second.x || first.output_name.localeCompare(second.output_name));
  }, [detectedScreens, device, draftScreenLayout]);
  const draftWorkspace = useMemo(() => getWorkspaceSize(detectedScreens), [detectedScreens]);

  function getContentValue(targetKey: string) {
    return draftContentByTarget[targetKey] || "";
  }

  function getContentItem(targetKey: string) {
    const url = getContentValue(targetKey);
    return mediaItems.find((item) => item.url === url);
  }

  function handleContentChange(targetKey: string, mediaUrl: string) {
    setDraftContentByTarget((current) => ({
      ...current,
      [targetKey]: mediaUrl,
    }));
    setStatusMessage("Cambio pendiente. Presiona Transmitir para enviarlo.");
  }

  async function handleTransmitContent() {
    if (!device) return;

    const validTargets = new Set(contentTargets.map((target) => target.key));
    const assignments = Object.entries(draftContentByTarget)
      .filter(([targetKey, mediaUrl]) => validTargets.has(targetKey) && mediaUrl)
      .map(([targetKey, mediaUrl]) => {
        const media = mediaItems.find((item) => item.url === mediaUrl);
        return media
          ? {
              target_key: targetKey,
              content_type: media.type,
              content_url: media.url,
              content_name: media.name,
            }
          : null;
      })
      .filter((assignment): assignment is NonNullable<typeof assignment> => Boolean(assignment));

    const saved = await updateDeviceContent(device.device_id, { assignments });
    if (!saved) {
      setStatusMessage("No se pudo guardar el contenido.");
      return;
    }

    setStatusMessage("Contenido transmitido.");
    setDevice(await getDevice(device.device_id));
  }

  function handleClearContent(targetKey: string) {
    handleContentChange(targetKey, "");
  }

  async function handleRotationChange(screenId: string, rotationValue: string) {
    if (!device) return;

    const updated = await updateDeviceScreen(device.device_id, screenId, Number(rotationValue));
    if (!updated) {
      setStatusMessage("No se pudo guardar la rotacion.");
      return;
    }

    setStatusMessage("Rotacion actualizada.");
    setDevice(await getDevice(device.device_id));
  }

  function startScreenDrag(screen: DeviceScreen, event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedTargetKey(screen.output_name);
    setDragState({
      outputName: screen.output_name,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: draftScreenLayout[screen.output_name]?.x ?? screen.x,
      startY: draftScreenLayout[screen.output_name]?.y ?? screen.y,
      workspaceWidth: draftWorkspace.width,
      workspaceHeight: draftWorkspace.height,
    });
  }

  function moveScreenDrag(event: PointerEvent<HTMLDivElement>) {
    if (!dragState || !device || !boardRef.current || event.pointerId !== dragState.pointerId) return;

    const board = boardRef.current.getBoundingClientRect();
    const screen = layoutScreens.find((item) => item.output_name === dragState.outputName);
    if (!screen) return;

    const scaleX = dragState.workspaceWidth / Math.max(board.width, 1);
    const scaleY = dragState.workspaceHeight / Math.max(board.height, 1);
    const nextX = clamp(Math.round(dragState.startX + (event.clientX - dragState.startClientX) * scaleX), -draftWorkspace.originX, dragState.workspaceWidth - draftWorkspace.originX - screen.width);
    const nextY = clamp(Math.round(dragState.startY + (event.clientY - dragState.startClientY) * scaleY), -draftWorkspace.originY, dragState.workspaceHeight - draftWorkspace.originY - screen.height);

    setDraftScreenLayout((current) => ({
      ...current,
      [dragState.outputName]: {
        x: nextX,
        y: nextY,
      },
    }));
    setStatusMessage("Layout pendiente. Guarda el layout para actualizar el JSON del agente.");
  }

  function stopScreenDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragState && event.pointerId === dragState.pointerId) {
      const draggedScreen = layoutScreens.find((screen) => screen.output_name === dragState.outputName);
      if (draggedScreen) {
        const snapped = snapScreenPosition(draggedScreen, layoutScreens);
        setDraftScreenLayout((current) => ({
          ...current,
          [dragState.outputName]: snapped,
        }));
        setStatusMessage("Pantalla acoplada. Guarda el layout para actualizar el JSON del agente.");
      }
      setDragState(null);
    }
  }

  async function handleSaveScreenLayout() {
    if (!device) return;

    const saved = await updateDeviceScreensLayout(
      device.device_id,
      (() => {
        const nextScreens = detectedScreens.map((screen) => ({
          output_name: screen.output_name,
          x: draftScreenLayout[screen.output_name]?.x ?? screen.x,
          y: draftScreenLayout[screen.output_name]?.y ?? screen.y,
        }));
        const minX = Math.min(...nextScreens.map((screen) => screen.x));
        const minY = Math.min(...nextScreens.map((screen) => screen.y));

        return nextScreens.map((screen) => ({
          ...screen,
          x: screen.x - minX,
          y: screen.y - minY,
        }));
      })(),
    );

    if (!saved) {
      setStatusMessage("No se pudo guardar el layout de pantallas.");
      return;
    }

    setStatusMessage("Layout de pantallas guardado.");
    setDevice(await getDevice(device.device_id));
  }

  async function handleTvConfigSave() {
    if (!device) return;

    const saved = await updateDeviceTvConfig(device.device_id, tvForm);
    if (!saved) {
      setStatusMessage("No se pudo guardar la configuracion TV.");
      return;
    }

    setStatusMessage("Configuracion TV actualizada.");
    setDevice(await getDevice(device.device_id));
  }

  function updateTvForm<K extends keyof TvFormState>(key: K, value: TvFormState[K]) {
    setTvForm((current) => ({ ...current, [key]: value }));
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    const uploaded = await uploadMedia(file);
    if (!uploaded) {
      setStatusMessage("No se pudo subir el archivo.");
      return;
    }

    setMediaItems(await listMedia());
    setStatusMessage("Archivo subido.");
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  }

  function toggleFavoriteMedia(url: string) {
    setFavoriteMediaUrls((current) => (current.includes(url) ? current.filter((item) => item !== url) : [...current, url]));
  }

  const selectedTarget = contentTargets.find((target) => target.key === selectedTargetKey);
  const hasDraftChanges = device
    ? contentTargets.some((target) => {
        const savedValue = device.content_assignments.find((assignment) => assignment.target_key === target.key)?.content_url || "";
        return (draftContentByTarget[target.key] || "") !== savedValue;
      })
    : false;
  const hasScreenLayoutChanges = device
    ? detectedScreens.some((screen) => {
        const draft = draftScreenLayout[screen.output_name];
        return Boolean(draft && (draft.x !== screen.x || draft.y !== screen.y));
      })
    : false;
  const galleryGroups = [
    {
      title: "Favoritos",
      icon: "star",
      items: mediaItems.filter((item) => favoriteMediaUrls.includes(item.url)),
    },
    {
      title: "Imagenes",
      icon: "image",
      items: mediaItems.filter((item) => item.type === "image"),
    },
    {
      title: "Videos",
      icon: "movie",
      items: mediaItems.filter((item) => item.type === "video"),
    },
    {
      title: "Promociones",
      icon: "campaign",
      items: mediaItems.filter((item) => /promo|promocion|publicidad|banner/i.test(item.name)),
    },
  ];

  if (isLoading) {
    return <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">Cargando pizarra...</p>;
  }

  if (!device) {
    return (
      <Card>
        <div className="text-center">
          <MaterialIcon className="text-4xl text-slate-400">error</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Agente no encontrado</p>
          <Button className="mt-4" onClick={() => navigate("/admin/players")}>Volver</Button>
        </div>
      </Card>
    );
  }

  if (device.state !== "ready" || detectedScreens.length === 0) {
    const blockedState = getBlockedStateCopy(device);

    return (
      <section className="grid gap-5">
        <Card className="border-dashed">
          <div className="mx-auto grid max-w-xl justify-items-center text-center">
            <div className={`grid h-14 w-14 place-items-center rounded-2xl ${blockedState.tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"}`}>
              <MaterialIcon className="text-3xl">{blockedState.icon}</MaterialIcon>
            </div>
            <span className={`mt-4 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] ${blockedState.tone === "amber" ? "bg-amber-100 text-amber-700" : "bg-sky-100 text-sky-700"}`}>
              {blockedState.badge}
            </span>
            <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-950">{blockedState.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{blockedState.description}</p>
            <p className="mt-2 text-sm font-semibold text-slate-700">No se puede gestionar contenido hasta que el agente este listo.</p>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">{device.enrollment_code || device.device_id}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button variant={returnToScreens ? "primary" : undefined} onClick={() => navigate(screensPath)}>
                <MaterialIcon className="text-base">connected_tv</MaterialIcon>
                Volver a Pantallas
              </Button>
              <Button onClick={() => navigate("/admin/players")}>
                <MaterialIcon className="text-base">arrow_back</MaterialIcon>
                Volver a Agentes
              </Button>
              <Button onClick={() => void refresh()}>
                <MaterialIcon className="text-base">refresh</MaterialIcon>
                Actualizar
              </Button>
            </div>
          </div>
        </Card>
        {device.screens.length || device.capture_devices.length ? (
          <Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <h3 className="font-semibold text-slate-950">Pantallas reportadas</h3>
                <div className="mt-3 grid gap-2">
                  {device.screens.map((screen) => (
                    <div key={screen.id} className={`rounded-lg border px-3 py-2 text-sm ${screen.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">{screen.output_name}</span>
                        <span className="text-xs font-extrabold uppercase tracking-wide">{screen.is_detected === false ? "No detectada recientemente" : "Detectada"}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(screen.last_reported_at)}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950">Capturadoras</h3>
                <div className="mt-3 grid gap-2">
                  {device.capture_devices.length ? (
                    device.capture_devices.map((captureDevice) => (
                      <div key={captureDevice.id} className={`rounded-lg border px-3 py-2 text-sm ${captureDevice.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold">{captureDevice.capture_id}</span>
                          <span className="text-xs font-extrabold uppercase tracking-wide">{captureDevice.is_detected === false ? "Capturadora no detectada" : "Capturadora detectada"}</span>
                        </div>
                        <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(captureDevice.last_reported_at)}</p>
                      </div>
                    ))
                  ) : (
                    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm font-semibold text-slate-500">Sin capturadoras reportadas.</p>
                  )}
                </div>
              </div>
            </div>
          </Card>
        ) : null}
      </section>
    );
  }

  return (
    <section className="grid gap-5">
      <input ref={imageInputRef} className="hidden" type="file" accept="image/*" onChange={(event) => handleUpload(event.target.files?.[0])} />
      <input ref={videoInputRef} className="hidden" type="file" accept="video/*" onChange={(event) => handleUpload(event.target.files?.[0])} />

      {statusMessage ? <p className="text-sm font-medium text-slate-600">{statusMessage}</p> : null}

      <Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="font-semibold text-slate-950">Estado de pantallas</h3>
            <p className="mt-1 text-sm text-slate-500">El Agent reporta salidas HDMI mediante capabilities.</p>
            <div className="mt-3 grid gap-2">
              {device.screens.map((screen) => (
                <div key={screen.id} className={`rounded-lg border px-3 py-2 text-sm ${screen.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">
                      {screen.output_name} · {screen.resolution}
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wide">{screen.is_detected === false ? "No detectada recientemente" : "Detectada"}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(screen.last_reported_at)}</p>
                  {screen.is_detected === false ? <p className="mt-1 text-xs font-semibold">El Agent no reporto esta salida en el ultimo capabilities.</p> : null}
                </div>
              ))}
              {missingScreensWithContent.length ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
                  Esta pantalla tiene contenido asignado, pero no fue reportada recientemente.
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-slate-950">Capturadoras</h3>
            <p className="mt-1 text-sm text-slate-500">Entradas de video para TV + publicidad.</p>
            <div className="mt-3 grid gap-2">
              {device.capture_devices.length ? (
                device.capture_devices.map((captureDevice) => (
                  <div key={captureDevice.id} className={`rounded-lg border px-3 py-2 text-sm ${captureDevice.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">{captureDevice.capture_id}</span>
                      <span className="text-xs font-extrabold uppercase tracking-wide">{captureDevice.is_detected === false ? "Capturadora no detectada" : "Capturadora detectada"}</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold opacity-80">
                      {captureDevice.device_path || "Sin ruta"} {captureDevice.name ? `· ${captureDevice.name}` : ""}
                    </p>
                    <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(captureDevice.last_reported_at)}</p>
                  </div>
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm font-semibold text-slate-500">Sin capturadoras reportadas.</p>
              )}
              {configuredCapture && configuredCapture.is_detected === false ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">La capturadora configurada no fue detectada.</p>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-5">
        <Card className="p-0">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="font-semibold text-slate-950">Pizarra de pantallas</h3>
              <p className="mt-1 text-sm text-slate-500">Ordena las pantallas como deben llegar en el JSON del agente.</p>
            </div>
            {device.mode === "individual" ? (
              <Button variant="primary" disabled={!hasScreenLayoutChanges} onClick={handleSaveScreenLayout}>
                <MaterialIcon className="text-base">open_with</MaterialIcon>
                Guardar layout
              </Button>
            ) : null}
          </div>

          <div className="p-4">
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-4">
              {device.mode === "tv_live" ? (
                <div className="grid aspect-video min-h-[320px] place-items-center rounded-xl bg-slate-950 text-white shadow-inner">
                  <div className="text-center">
                    <MaterialIcon className="text-5xl text-slate-300">settings_input_hdmi</MaterialIcon>
                    <p className="mt-2 text-lg font-semibold">TV Live / Captura</p>
                    <p className="mt-1 text-sm text-slate-300">Overlay configurable desde el panel lateral.</p>
                  </div>
                </div>
              ) : device.mode === "individual" ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
                  <div
                    ref={boardRef}
                    className="relative mx-auto w-full touch-none select-none overflow-hidden rounded-2xl border border-slate-300 bg-[#cfd4db] shadow-inner"
                    style={{
                      aspectRatio: `${draftWorkspace.width} / ${draftWorkspace.height}`,
                      maxHeight: "54vh",
                      backgroundImage:
                        "linear-gradient(rgba(71,85,105,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(71,85,105,0.16) 1px, transparent 1px), linear-gradient(135deg, #d7dbe1, #bec6d0)",
                      backgroundSize: "48px 48px, 48px 48px, 100% 100%",
                    }}
                    onPointerMove={moveScreenDrag}
                    onPointerUp={stopScreenDrag}
                    onPointerCancel={stopScreenDrag}
                  >
                    {layoutScreens.map((screen) => {
                      const content = getContentItem(screen.output_name);
                      const left = ((screen.x + draftWorkspace.originX) / draftWorkspace.width) * 100;
                      const top = ((screen.y + draftWorkspace.originY) / draftWorkspace.height) * 100;
                      const width = (screen.width / draftWorkspace.width) * 100;
                      const height = (screen.height / draftWorkspace.height) * 100;

                      return (
                        <div
                          key={screen.id}
                          className={`absolute rounded-lg border bg-white p-1 shadow-[0_12px_28px_rgba(15,23,42,0.18)] transition ${
                            selectedTargetKey === screen.output_name ? "border-blue-400 ring-4 ring-blue-500/15" : "border-slate-200 hover:border-blue-200"
                          }`}
                          style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
                        >
                          <div
                            className="relative h-full cursor-grab overflow-hidden rounded-lg border border-slate-700 bg-slate-900 active:cursor-grabbing"
                            onPointerDown={(event) => startScreenDrag(screen, event)}
                          >
                            {content?.type === "image" ? <img className="h-full w-full object-cover" style={{ transform: `rotate(${screen.rotation || 0}deg)` }} src={content.url} alt="" /> : null}
                            {content?.type === "video" ? <video className="h-full w-full object-cover" style={{ transform: `rotate(${screen.rotation || 0}deg)` }} src={content.url} muted loop autoPlay playsInline /> : null}
                            {!content ? (
                              <div className="grid h-full place-items-center text-center text-white">
                                <div>
                                  <MaterialIcon className="text-3xl text-slate-400">connected_tv</MaterialIcon>
                                  <p className="mt-1 text-sm font-semibold">{screen.output_name}</p>
                                  <p className="mt-0.5 text-xs text-slate-400">{screen.resolution}</p>
                                </div>
                              </div>
                            ) : null}
                            <span className="absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">{screen.output_name}</span>
                            <span className="absolute bottom-1.5 right-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-slate-100">
                              x:{screen.x} y:{screen.y} / {screen.rotation || 0}deg
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <aside className="grid content-start gap-2 rounded-xl border border-slate-200 bg-white p-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-950">Pantallas HDMI</h4>
                      <p className="mt-1 text-xs text-slate-500">Selecciona una pantalla y asigna contenido desde la galeria.</p>
                    </div>
                    {layoutScreens.map((screen) => {
                      const content = getContentItem(screen.output_name);
                      return (
                        <div
                          key={screen.id}
                          className={`grid gap-2 rounded-lg border p-2 transition ${
                            selectedTargetKey === screen.output_name ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-slate-50 hover:border-blue-200"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <button className="text-sm font-bold text-blue-700 hover:text-blue-800" type="button" onClick={() => setSelectedTargetKey(screen.output_name)}>
                              {screen.output_name}
                            </button>
                            <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">{screen.rotation || 0}deg</span>
                          </div>
                          <p className="truncate text-sm text-slate-600">{content?.name || "Sin contenido"}</p>
                          <label className="grid gap-1.5">
                            <span className="text-xs font-semibold text-slate-600">Rotacion</span>
                            <Select
                              value={String(screen.rotation || 0)}
                              options={[
                                { value: "0", label: "0 grados" },
                                { value: "90", label: "90 grados" },
                                { value: "180", label: "180 grados" },
                                { value: "270", label: "270 grados" },
                              ]}
                              onChange={(value) => handleRotationChange(screen.id, value)}
                            />
                          </label>
                          <button className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-700" type="button" onClick={() => setSelectedTargetKey(screen.output_name)}>
                            Escoger contenido
                          </button>
                        </div>
                      );
                    })}
                  </aside>
                </div>
              ) : (
                <div
                  className="relative mx-auto w-full"
                  style={{
                    aspectRatio: `${bounds.width} / ${bounds.height}`,
                    maxHeight: "68vh",
                  }}
                >
                  {detectedScreens.map((screen) => {
                    const left = ((screen.x - bounds.minX) / bounds.width) * 100;
                    const top = ((screen.y - bounds.minY) / bounds.height) * 100;
                    const width = (screen.width / bounds.width) * 100;
                    const height = (screen.height / bounds.height) * 100;
                    const content = device.mode === "videowall" ? getContentItem("videowall") : getContentItem(screen.output_name);

                    return (
                      <div
                        key={screen.id}
                        className="absolute rounded-xl bg-slate-950 p-[clamp(6px,0.8vw,14px)] shadow-[0_18px_45px_rgba(15,23,42,0.25)]"
                        style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
                      >
                        <div className="relative h-full overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                          {content?.type === "image" ? <img className="h-full w-full object-cover" style={{ transform: `rotate(${screen.rotation || 0}deg)` }} src={content.url} alt="" /> : null}
                          {content?.type === "video" ? <video className="h-full w-full object-cover" style={{ transform: `rotate(${screen.rotation || 0}deg)` }} src={content.url} muted loop autoPlay playsInline /> : null}
                          {!content ? (
                            <div className="grid h-full place-items-center text-center text-white">
                              <div>
                                <MaterialIcon className="text-3xl text-slate-400">connected_tv</MaterialIcon>
                                <p className="mt-1 text-sm font-semibold">{screen.output_name}</p>
                                <p className="mt-0.5 text-xs text-slate-400">{screen.resolution}</p>
                              </div>
                            </div>
                          ) : null}
                          <span className="absolute left-2 top-2 rounded bg-black/65 px-2 py-1 text-xs font-semibold text-white">{screen.output_name}</span>
                          <span className="absolute bottom-2 right-2 rounded bg-black/55 px-2 py-1 text-[11px] font-semibold text-slate-100">{screen.resolution} / {screen.rotation || 0}deg</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Card>

        {device.mode === "tv_live" ? (
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-950">TV + publicidad</h3>
                <p className="mt-1 text-sm text-slate-500">Configura la capturadora HDMI y el banner opcional que recibira el agente.</p>
              </div>
              <Button variant="primary" onClick={handleTvConfigSave}>
                <MaterialIcon className="text-base">save</MaterialIcon>
                Guardar configuracion
              </Button>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <h4 className="text-sm font-semibold text-slate-900">Fuente de video</h4>
                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Source</span>
                  <input
                    className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    value={tvForm.input_source}
                    onChange={(event) => updateTvForm("input_source", event.target.value)}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Width</span>
                    <input
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      min={1}
                      type="number"
                      value={tvForm.input_width}
                      onChange={(event) => updateTvForm("input_width", Number(event.target.value))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Height</span>
                    <input
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      min={1}
                      type="number"
                      value={tvForm.input_height}
                      onChange={(event) => updateTvForm("input_height", Number(event.target.value))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">FPS</span>
                    <input
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      min={1}
                      type="number"
                      value={tvForm.input_framerate}
                      onChange={(event) => updateTvForm("input_framerate", Number(event.target.value))}
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-sm font-semibold text-slate-900">Overlay / banner</h4>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                      className="h-4 w-4 accent-blue-600"
                      type="checkbox"
                      checked={tvForm.overlay_enabled}
                      onChange={(event) => updateTvForm("overlay_enabled", event.target.checked)}
                    />
                    Activado
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Posicion</span>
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
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Tamano</span>
                    <Select
                      value={String(tvForm.overlay_size_percent)}
                      options={[
                        { value: "20", label: "20%" },
                        { value: "25", label: "25%" },
                      ]}
                      onChange={(value) => updateTvForm("overlay_size_percent", Number(value) === 20 ? 20 : 25)}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Visibilidad</span>
                    <Select
                      value={tvForm.visibility_mode}
                      options={[
                        { value: "permanent", label: "Permanente" },
                        { value: "timed", label: "Por tiempos" },
                      ]}
                      onChange={(value) => updateTvForm("visibility_mode", value as TvOverlayVisibilityMode)}
                    />
                  </label>
                </div>

                {tvForm.overlay_position === "L" ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Left percent</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.overlay_left_percent}
                        onChange={(event) => updateTvForm("overlay_left_percent", Number(event.target.value))}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Bottom percent</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.overlay_bottom_percent}
                        onChange={(event) => updateTvForm("overlay_bottom_percent", Number(event.target.value))}
                      />
                    </label>
                  </div>
                ) : null}

                {tvForm.visibility_mode === "timed" ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Visible seg.</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.visible_seconds}
                        onChange={(event) => updateTvForm("visible_seconds", Number(event.target.value))}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Oculto seg.</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.hidden_seconds}
                        onChange={(event) => updateTvForm("hidden_seconds", Number(event.target.value))}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Transicion seg.</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.transition_seconds}
                        onChange={(event) => updateTvForm("transition_seconds", Number(event.target.value))}
                      />
                    </label>
                  </div>
                ) : null}
              </div>
            </div>
          </Card>
        ) : null}

        <Card>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-950">Galeria multimedia</h3>
              <p className="mt-1 text-sm text-slate-500">
                Selecciona un HDMI en el panel lateral y luego elige el contenido.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={!hasDraftChanges} onClick={handleTransmitContent}>
                <MaterialIcon className="text-base">cast</MaterialIcon>
                Transmitir
              </Button>
              <Button onClick={() => imageInputRef.current?.click()}>
                <MaterialIcon className="text-base">image</MaterialIcon>
                Imagen
              </Button>
              <Button onClick={() => videoInputRef.current?.click()}>
                <MaterialIcon className="text-base">movie</MaterialIcon>
                Video
              </Button>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Destino seleccionado</span>
            <span className="rounded-md bg-white px-2.5 py-1 text-sm font-bold text-blue-700">{selectedTarget?.label || "Sin destino"}</span>
            {selectedTargetKey ? (
              <button className="ml-auto rounded-md px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50" type="button" onClick={() => handleClearContent(selectedTargetKey)}>
                Quitar contenido
              </button>
            ) : null}
          </div>

          {hasDraftChanges ? (
            <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
              Hay cambios pendientes. Presiona Transmitir para enviarlos al agente.
            </p>
          ) : null}

          {mediaItems.length ? (
            <div className="grid gap-5">
              {galleryGroups.map((group) => (
                <section key={group.title} className="grid gap-3">
                  <div className="flex items-center gap-2">
                    <MaterialIcon className="text-base text-blue-600">{group.icon}</MaterialIcon>
                    <h4 className="text-sm font-bold text-slate-950">{group.title}</h4>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">{group.items.length}</span>
                  </div>

                  {group.items.length ? (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {group.items.map((item) => {
                        const isAssigned = selectedTargetKey ? getContentValue(selectedTargetKey) === item.url : false;
                        const isFavorite = favoriteMediaUrls.includes(item.url);

                        return (
                          <article
                            key={`${group.title}-${item.url}`}
                            className={`group relative overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:border-blue-300 hover:shadow-md ${
                              isAssigned ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
                            }`}
                          >
                            <button
                              className={`absolute right-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border text-sm shadow-sm transition ${
                                isFavorite ? "border-amber-200 bg-amber-100 text-amber-600" : "border-white/70 bg-black/45 text-white hover:bg-black/60"
                              }`}
                              type="button"
                              onClick={() => toggleFavoriteMedia(item.url)}
                              title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
                            >
                              <MaterialIcon className="text-base">{isFavorite ? "star" : "star_border"}</MaterialIcon>
                            </button>

                            <button
                              className="block w-full text-left"
                              type="button"
                              onClick={() => {
                                if (selectedTargetKey) handleContentChange(selectedTargetKey, item.url);
                              }}
                            >
                              <div className="aspect-video overflow-hidden bg-slate-900">
                                {item.type === "image" ? <img className="h-full w-full object-cover transition group-hover:scale-[1.02]" src={item.url} alt="" /> : null}
                                {item.type === "video" ? <video className="h-full w-full object-cover" src={item.url} muted loop playsInline /> : null}
                              </div>
                              <div className="flex items-center justify-between gap-2 p-3">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                                  <p className="mt-0.5 text-xs font-medium text-slate-500">{item.type === "video" ? "Video" : "Imagen"}</p>
                                </div>
                                <span className={`rounded px-2 py-1 text-xs font-semibold ${isAssigned ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}>
                                  {isAssigned ? "Seleccionado" : selectedTarget?.label || "Elegir"}
                                </span>
                              </div>
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">Sin contenido en esta seccion.</div>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <div className="grid min-h-40 place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center">
              <div>
                <MaterialIcon className="text-4xl text-slate-400">perm_media</MaterialIcon>
                <p className="mt-2 text-sm font-semibold text-slate-700">Todavia no hay archivos cargados</p>
                <p className="mt-1 text-sm text-slate-500">Sube una imagen o video para asignarlo a una pantalla.</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
