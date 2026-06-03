import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Location } from "../../features/locations/locationApi";
import { listLocations } from "../../features/locations/locationApi";
import { getMyDevice, listMyDevices, updateMyDeviceContent, updateMyDeviceScreen, updateMyDeviceScreensLayout } from "../../features/devices/deviceApi";
import type { Device, DeviceContentAssignment, DeviceDetail, DeviceScreen } from "../../features/devices/types";
import type { MediaItem } from "../../features/media/types";
import { listMedia } from "../../features/media/mediaApi";
import Select from "../../components/ui/Select";

// ─── Helpers ───

function timeAgo(dateString: string | null): string {
  if (!dateString) return "—";
  const diff = Date.now() - new Date(dateString).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "hace segundos";
  if (min < 60) return `hace ${min}min`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `hace ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `hace ${days}d`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="grid gap-2">
      <span className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
        {label}
        <span className="font-mono text-slate-400">{Math.round(value)}%</span>
      </span>
      <input className="accent-blue-600" type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function isOnline(device: Device): boolean {
  if (!device.last_seen_at) return false;
  return Date.now() - new Date(device.last_seen_at).getTime() < 5 * 60 * 1000;
}

function modeLabel(mode: string): string {
  if (mode === "videowall") return "Videowall";
  if (mode === "tv_live") return "TV Live";
  if (mode === "menu_digital") return "Menu Digital";
  return mode || "—";
}

function ModeBadge({ mode }: { mode: string }) {
  const label = modeLabel(mode);
  const colors: Record<string, string> = {
    Videowall: "bg-sky-100 text-sky-700 ring-1 ring-sky-200",
    "TV Live": "bg-violet-100 text-violet-700 ring-1 ring-violet-200",
    "Menu Digital": "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
  };
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${colors[label] || "bg-slate-100 text-slate-600 ring-1 ring-slate-200"}`}>
      {label}
    </span>
  );
}

// ─── AssignModal ───

type Tab = "todos" | "imagenes" | "videos";

function AssignModal({
  outputName,
  deviceId,
  mediaItems,
  currentContent,
  onAssign,
  onClose,
}: {
  outputName: string;
  deviceId: string;
  mediaItems: MediaItem[];
  currentContent: DeviceContentAssignment | undefined;
  onAssign: (deviceId: string, outputName: string, item: MediaItem) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("todos");
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);

  const filteredItems = mediaItems.filter((item) => {
    if (tab === "imagenes") return item.type === "image";
    if (tab === "videos") return item.type === "video";
    return true;
  });

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: "todos", label: "Todos", icon: "apps" },
    { key: "imagenes", label: "Imagenes", icon: "image" },
    { key: "videos", label: "Videos", icon: "movie" },
  ];

  const handleAssign = () => {
    const item = mediaItems.find((m) => m.url === selectedUrl);
    if (!item) return;
    onAssign(deviceId, outputName, item);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="flex w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Asignar contenido</p>
            <h3 className="mt-0.5 text-lg font-semibold text-slate-900">{outputName}</h3>
          </div>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>
        {currentContent && (
          <div className="mx-6 mt-4 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            {currentContent.content_type === "video" ? (
              <video className="h-12 w-20 shrink-0 rounded object-cover" src={currentContent.content_url} muted preload="metadata" />
            ) : (
              <img className="h-12 w-20 shrink-0 rounded object-cover" src={currentContent.content_url} alt={currentContent.content_name} />
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-400">Contenido actual</p>
              <p className="truncate text-sm font-medium text-slate-900">{currentContent.content_name}</p>
            </div>
          </div>
        )}
        <div className="mx-6 mt-4 flex gap-1 rounded-lg bg-slate-100 p-1">
          {tabs.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
              <span className="material-symbols-outlined text-lg">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
        {filteredItems.length === 0 ? (
          <div className="mx-6 my-6 rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center text-sm text-slate-400">
            {mediaItems.length === 0 ? "No hay archivos en tu biblioteca. Subi desde la pagina Contenido." : `No hay ${tab === "imagenes" ? "imagenes" : "videos"} en tu biblioteca.`}
          </div>
        ) : (
          <div className="mx-6 my-4 grid max-h-80 gap-3 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
            {filteredItems.map((item) => {
              const isSelected = selectedUrl === item.url;
              return (
                <button key={item.url} type="button" onClick={() => setSelectedUrl(item.url)} className={`group relative overflow-hidden rounded-xl border text-left transition ${isSelected ? "border-blue-400 ring-2 ring-blue-500/30" : "border-slate-200 hover:border-blue-200 hover:shadow-sm"}`}>
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    {item.type === "video" ? (
                      <div className="relative h-full w-full">
                        <video className="h-full w-full object-cover" src={item.url} muted preload="metadata" />
                        <span className="absolute inset-0 grid place-items-center"><span className="grid h-9 w-9 place-items-center rounded-full bg-black/40 text-white"><span className="material-symbols-outlined text-lg">play_arrow</span></span></span>
                      </div>
                    ) : <img className="h-full w-full object-cover" src={item.url} alt={item.name} loading="lazy" />}
                  </div>
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <span className={`material-symbols-outlined text-sm ${item.type === "video" ? "text-violet-500" : "text-sky-500"}`}>{item.type === "video" ? "movie" : "image"}</span>
                    <span className="min-w-0 truncate text-xs font-medium text-slate-700">{item.name}</span>
                    {isSelected && <span className="material-symbols-outlined ml-auto text-sm text-blue-600">check_circle</span>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Cancelar</button>
          <button type="button" disabled={!selectedUrl} onClick={handleAssign} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500">Asignar</button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ───

export default function ClientLocationsPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [deviceDetails, setDeviceDetails] = useState<Record<string, DeviceDetail>>({});
  const [loading, setLoading] = useState(true);
  const [transmitting, setTransmitting] = useState<Record<string, boolean>>({});
  const [draftAssignments, setDraftAssignments] = useState<Record<string, Record<string, MediaItem>>>({});
  const [assignTarget, setAssignTarget] = useState<{ deviceId: string; outputName: string } | null>(null);
  const [managerDeviceId, setManagerDeviceId] = useState<string | null>(null);
  const [editingBoard, setEditingBoard] = useState(false);
  const [selectedScreen, setSelectedScreen] = useState<DeviceScreen | null>(null);
  const [dragState, setDragState] = useState<{
    screenId: string; mode: "move" | "resize"; startX: number; startY: number;
    origX: number; origY: number; origW: number; origH: number; boardRect: DOMRect;
  } | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [locs, devs, media] = await Promise.all([listLocations(), listMyDevices(), listMedia()]);
        if (cancelled) return;
        setLocations(locs); setDevices(devs); setMediaItems(media);
        if (locs.length > 0) setSelectedLocationId(locs[0].id);
      } catch { /* ignore */ } finally { if (!cancelled) setLoading(false); }
    }
    load(); return () => { cancelled = true; };
  }, []);

  const loadDetailsForLocation = useCallback(async (locationId: string) => {
    const locDevices = devices.filter((d) => d.location_id === locationId);
    if (locDevices.length === 0) return;
    const results = await Promise.allSettled(locDevices.map((d) => getMyDevice(d.device_id)));
    const details: Record<string, DeviceDetail> = {};
    for (const r of results) { if (r.status === "fulfilled" && r.value) details[r.value.device_id] = r.value; }
    setDeviceDetails((prev) => ({ ...prev, ...details }));
  }, [devices]);

  useEffect(() => { if (selectedLocationId) loadDetailsForLocation(selectedLocationId); }, [selectedLocationId, loadDetailsForLocation]);

  const selectedLocation = locations.find((l) => l.id === selectedLocationId) ?? locations[0];
  const locationDevices = useMemo(() => devices.filter((d) => d.location_id === selectedLocation?.id), [devices, selectedLocation?.id]);
  const onlineCount = locationDevices.filter((d) => isOnline(d)).length;
  const totalScreens = locationDevices.reduce((sum, d) => sum + ((d as Device & { screen_count?: number }).screen_count ?? 0), 0);

  function getScreenContent(deviceId: string, outputName: string) {
    const draft = draftAssignments[deviceId]?.[outputName];
    if (draft) return { item: draft, isDraft: true as const };
    const detail = deviceDetails[deviceId];
    if (!detail) return null;
    const a = detail.content_assignments.find((ca) => ca.target_key === outputName);
    if (!a) return null;
    return { item: { name: a.content_name, type: a.content_type, url: a.content_url, size: 0 }, isDraft: false as const };
  }

  function handleAssign(deviceId: string, outputName: string, item: MediaItem) {
    setDraftAssignments((prev) => { const dd = { ...(prev[deviceId] || {}) }; dd[outputName] = item; return { ...prev, [deviceId]: dd }; });
    setAssignTarget(null);
  }

  async function handleTransmit(deviceId: string) {
    const drafts = draftAssignments[deviceId]; if (!drafts) return;
    setTransmitting((prev) => ({ ...prev, [deviceId]: true }));
    const detail = deviceDetails[deviceId]; const existing = detail?.content_assignments ?? [];
    const updated: Array<{ target_key: string; content_type: "image" | "video"; content_url: string; content_name: string; fit_mode: "contain" | "cover" | "center" }> = Object.entries(drafts).map(([k, v]) => ({ target_key: k, content_type: v.type as "image" | "video", content_url: v.url, content_name: v.name, fit_mode: "cover" as "contain" | "cover" | "center" }));
    for (const a of existing) { if (!drafts[a.target_key]) updated.push({ target_key: a.target_key, content_type: a.content_type, content_url: a.content_url, content_name: a.content_name, fit_mode: a.fit_mode }); }
    const result = await updateMyDeviceContent(deviceId, { assignments: updated });
    if (result) { const r = await getMyDevice(deviceId); if (r) setDeviceDetails((prev) => ({ ...prev, [deviceId]: r })); setDraftAssignments((prev) => { const n = { ...prev }; delete n[deviceId]; return n; }); }
    setTransmitting((prev) => ({ ...prev, [deviceId]: false }));
  }

  async function handleRotationChange(deviceId: string, screenId: string, rotation: number) {
    const u = await updateMyDeviceScreen(deviceId, screenId, rotation);
    if (u) { const r = await getMyDevice(deviceId); if (r) setDeviceDetails((prev) => ({ ...prev, [deviceId]: r })); }
  }

  async function handlePositionChange(deviceId: string, outputName: string, dx: number, dy: number) {
    const d = deviceDetails[deviceId]; if (!d) return;
    const ss = d.screens.map((s) => ({ output_name: s.output_name, x: s.output_name === outputName ? s.x + dx : s.x, y: s.output_name === outputName ? s.y + dy : s.y }));
    const u = await updateMyDeviceScreensLayout(deviceId, ss);
    if (u) { const r = await getMyDevice(deviceId); if (r) setDeviceDetails((prev) => ({ ...prev, [deviceId]: r })); }
  }

  function startDrag(e: React.PointerEvent, screen: DeviceScreen) {
    if (!editingBoard || !boardRef.current) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setSelectedScreen(screen);
    setDragState({ screenId: screen.id, mode: "move", startX: e.clientX, startY: e.clientY, origX: screen.x, origY: screen.y, origW: screen.width || 1920, origH: screen.height || 1080, boardRect: boardRef.current.getBoundingClientRect() });
  }

  function startResize(e: React.PointerEvent, screen: DeviceScreen) {
    if (!editingBoard || !boardRef.current) return;
    e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({ screenId: screen.id, mode: "resize", startX: e.clientX, startY: e.clientY, origX: screen.x, origY: screen.y, origW: screen.width || 1920, origH: screen.height || 1080, boardRect: boardRef.current.getBoundingClientRect() });
  }

  function handleDrag(e: React.PointerEvent) {
    if (!dragState || !managerDeviceId) return;
    const detail = deviceDetails[managerDeviceId]; if (!detail) return;
    const rect = dragState.boardRect;
    const dx = ((e.clientX - dragState.startX) / rect.width) * 100;
    const dy = ((e.clientY - dragState.startY) / rect.height) * 100;
    const sxs = detail.screens.filter((s) => s.is_detected).map((s) => s.x);
    const sxe = detail.screens.filter((s) => s.is_detected).map((s) => s.x + (s.width || 1920));
    const minX = Math.min(...sxs); const maxX = Math.max(...sxe);
    const totalW = maxX - minX || 1920;
    const totalH = (Math.max(...detail.screens.map((s) => s.y + (s.height || 1080))) - Math.min(...detail.screens.map((s) => s.y))) || 1080;
    if (dragState.mode === "resize") {
      setDeviceDetails((prev) => {
        const d = prev[managerDeviceId]; if (!d) return prev;
        return { ...prev, [managerDeviceId]: { ...d, screens: d.screens.map((s) => s.id === dragState.screenId ? { ...s, width: Math.max(50, dragState.origW + (dx * totalW) / 100), height: Math.max(50, dragState.origH + (dy * totalH) / 100) } : s) } };
      });
      return;
    }
    const nx = clamp(dragState.origX + (dx * totalW) / 100, 0, maxX);
    const ny = clamp(dragState.origY + (dy * totalH) / 100, 0, 9999);
    setDeviceDetails((prev) => {
      const d = prev[managerDeviceId]; if (!d) return prev;
      return { ...prev, [managerDeviceId]: { ...d, screens: d.screens.map((s) => s.id === dragState.screenId ? { ...s, x: nx, y: ny } : s) } };
    });
  }

  function endDrag() { setDragState(null); }

  const sortedLocations = useMemo(() => [...locations].sort((a, b) => a.name.localeCompare(b.name)), [locations]);

  if (loading) return <div className="flex items-center justify-center py-24"><p className="text-sm text-slate-500">Cargando sedes...</p></div>;
  if (locations.length === 0) return <div className="flex items-center justify-center py-24"><p className="text-sm text-slate-500">No hay sedes registradas.</p></div>;

  const managerDevice = managerDeviceId ? devices.find((d) => d.device_id === managerDeviceId) : null;
  const managerDetail = managerDeviceId ? deviceDetails[managerDeviceId] : null;

  return (
    <div className="space-y-6">
      {/* Location tabs */}
      <div className="flex items-center border-b border-slate-200">
        {sortedLocations.map((loc) => {
          const locDevices = devices.filter((d) => d.location_id === loc.id);
          const isSelected = loc.id === selectedLocationId;
          return (
            <button key={loc.id} type="button" onClick={() => setSelectedLocationId(loc.id)}
              className={`flex items-center gap-2.5 border-b-2 px-5 py-3 text-sm font-semibold transition ${isSelected ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"}`}>
              <span className="material-symbols-outlined text-lg">storefront</span>
              <span>{loc.name}</span>
              <span className={`h-2 w-2 rounded-full ${locDevices.some((d) => isOnline(d)) ? "bg-emerald-500" : "bg-red-500"}`} />
            </button>
          );
        })}
      </div>

      {/* Location summary */}
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-900">{selectedLocation.name}</h2>
            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${onlineCount === 0 ? "bg-red-50 text-red-700 ring-1 ring-red-200" : onlineCount === locationDevices.length && locationDevices.length > 0 ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"}`}>
              {locationDevices.length === 0 ? "Sin equipos" : onlineCount === 0 ? "Sin conexion" : onlineCount === locationDevices.length ? "Operativa" : "Parcial"}
            </span>
          </div>
          <div className="flex items-center gap-5 text-sm">
            <div className="text-center"><p className="text-lg font-semibold text-slate-900">{locationDevices.length}</p><p className="text-[10px] font-medium text-slate-400">Equipos</p></div>
            <div className="text-center"><p className="text-lg font-semibold text-emerald-600">{onlineCount}</p><p className="text-[10px] font-medium text-slate-400">Online</p></div>
            <div className="text-center"><p className="text-lg font-semibold text-slate-400">{locationDevices.length - onlineCount}</p><p className="text-[10px] font-medium text-slate-400">Offline</p></div>
            <div className="text-center"><p className="text-lg font-semibold text-slate-900">{totalScreens}</p><p className="text-[10px] font-medium text-slate-400">Pantallas</p></div>
          </div>
        </div>
        <p className="mt-1.5 text-sm text-slate-500">{selectedLocation.address || "Sin direccion registrada"}</p>
      </div>

      {/* Device cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {locationDevices.length === 0 && (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-400">No hay equipos vinculados a esta sede.</div>
        )}
        {locationDevices.map((device) => {
          const online = isOnline(device);
          const sc = (device as Device & { screen_count?: number }).screen_count ?? 0;
          return (
            <div key={device.device_id} className={`rounded-xl border shadow-sm transition ${online ? "border-slate-200 bg-white hover:shadow-md" : "border-slate-200 bg-slate-50"}`}>
              <div className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-blue-600">
                    <span className="material-symbols-outlined text-xl">{device.mode === "videowall" ? "dashboard" : device.mode === "tv_live" ? "live_tv" : "devices"}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <ModeBadge mode={device.mode} />
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${online ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200"}`}>{online ? "Online" : "Offline"}</span>
                  </div>
                </div>
                <div className="mt-3">
                  <p className="truncate text-sm font-semibold text-slate-900">{device.device_id.slice(0, 22)}</p>
                  <div className="mt-2 flex gap-4 text-xs text-slate-500">
                    <span>{sc} pantalla{sc !== 1 ? "s" : ""}</span>
                    <span>Ultimo: {timeAgo(device.last_seen_at)}</span>
                  </div>
                </div>
                <button type="button" onClick={() => { setManagerDeviceId(device.device_id); setEditingBoard(false); setSelectedScreen(null); if (!deviceDetails[device.device_id]) getMyDevice(device.device_id).then((d) => { if (d) setDeviceDetails((prev) => ({ ...prev, [device.device_id]: d })); }); }} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700">
                  <span className="material-symbols-outlined text-base">dashboard</span>
                  Gestionar contenido
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Device Manager Modal */}
      {managerDeviceId && managerDevice && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 shadow-sm">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => { setManagerDeviceId(null); setEditingBoard(false); setSelectedScreen(null); }} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <span className="material-symbols-outlined text-xl">arrow_back</span>
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">{managerDevice.device_id.slice(0, 22)}</h2>
                  <ModeBadge mode={managerDevice.mode} />
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${isOnline(managerDevice) ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200"}`}>{isOnline(managerDevice) ? "Online" : "Offline"}</span>
                </div>
                <p className="text-xs text-slate-400">Ultimo visto: {timeAgo(managerDevice.last_seen_at)}{managerDevice.local_ip ? ` · IP: ${managerDevice.local_ip}` : ""}{managerDevice.agent_version ? ` · v${managerDevice.agent_version}` : ""}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setEditingBoard((c) => !c)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${editingBoard ? "bg-blue-600 text-white hover:bg-blue-700" : "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"}`}>
                <span className="material-symbols-outlined text-sm">{editingBoard ? "done" : "edit"}</span>
                {editingBoard ? "Terminar" : "Editar pizarra"}
              </button>
              {draftAssignments[managerDevice.device_id] && Object.keys(draftAssignments[managerDevice.device_id]).length > 0 && (
                <>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700">{Object.keys(draftAssignments[managerDevice.device_id]).length} pend.</span>
                  <button type="button" disabled={transmitting[managerDevice.device_id]} onClick={() => handleTransmit(managerDevice.device_id)} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500">
                    {transmitting[managerDevice.device_id] ? <><span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>Transmitiendo...</> : <><span className="material-symbols-outlined text-sm">cell_tower</span>Transmitir</>}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {!managerDetail ? (
              <div className="flex items-center justify-center py-20 text-sm text-slate-400">Cargando...</div>
            ) : (
              <div className="mx-auto max-w-6xl space-y-6">
                {/* Pizarra */}
                <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">Pizarra</p>
                    <h3 className="mt-1 text-lg font-semibold text-slate-900">{managerDevice.device_id.slice(0, 22)}</h3>
                  </div>
                  <div className="p-5">
                    {(() => {
                      const ds = managerDetail.screens.filter((s) => s.is_detected && !s.missing_since);
                      if (ds.length === 0) return <p className="text-center text-sm text-slate-400 py-10">No hay pantallas detectadas.</p>;
                      const minX = Math.min(...ds.map((s) => s.x)), minY = Math.min(...ds.map((s) => s.y));
                      const maxX = Math.max(...ds.map((s) => s.x + (s.width || 1920))), maxY = Math.max(...ds.map((s) => s.y + (s.height || 1080)));
                      const tw = maxX - minX || 1920, th = maxY - minY || 1080;
                      const nx = (x: number) => ((x - minX) / tw) * 100, ny = (y: number) => ((y - minY) / th) * 100;
                      const nw = (w: number) => (w / tw) * 100, nh = (h: number) => (h / th) * 100;
                      return (
                        <>
                          <div ref={boardRef} className={`relative aspect-[16/9] overflow-hidden rounded-[18px] border bg-[#d8dbe0] shadow-inner ${editingBoard ? "border-blue-300 ring-4 ring-blue-500/10" : "border-slate-300"}`}
                            onPointerMove={editingBoard ? handleDrag : undefined} onPointerUp={editingBoard ? endDrag : undefined} onPointerCancel={editingBoard ? endDrag : undefined}>
                            <div className="absolute inset-5 rounded-[14px] border border-slate-400/50 bg-[#c9cdd3]" /><div className="absolute inset-x-[18%] bottom-[8%] h-2 rounded-full bg-slate-500/30" />
                            <div className="absolute left-[4%] top-[6%] rounded-md bg-slate-700 px-2 py-1 text-xs font-semibold text-white shadow-sm">Entrada</div>
                            <div className="absolute bottom-[6%] right-[5%] rounded-md bg-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-300">Caja</div>
                            {ds.map((screen) => {
                              const c = getScreenContent(managerDevice.device_id, screen.output_name);
                              const isSel = selectedScreen?.id === screen.id;
                              return (
                                <div key={screen.output_name} className={`absolute rounded-[10px] border p-1.5 shadow-lg transition ${editingBoard ? "cursor-move" : ""} ${isSel ? "border-blue-400 ring-4 ring-blue-500/20" : "border-slate-500"}`}
                                  style={{ left: `${nx(screen.x)}%`, top: `${ny(screen.y)}%`, width: `${nw(screen.width || 1920)}%`, height: `${nh(screen.height || 1080)}%`, transform: screen.rotation ? `rotate(${screen.rotation}deg)` : undefined }}
                                  onPointerDown={editingBoard ? (e) => startDrag(e, screen) : undefined} onClick={() => editingBoard && setSelectedScreen(screen)}>
                                  {editingBoard && <button className="absolute -right-2 -top-2 z-10 grid h-6 w-6 place-items-center rounded-full bg-red-600 text-white shadow-md hover:bg-red-700" type="button" onClick={(e) => e.stopPropagation()}><span className="material-symbols-outlined text-sm">close</span></button>}
                                  <div className="relative flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-[7px] border border-slate-700 bg-gradient-to-b from-slate-800 to-slate-950 p-2 text-white">
                                    {c && c.isDraft === false && c.item.url ? (c.item.type === "video" ? <video className="absolute inset-0 h-full w-full object-cover" src={c.item.url} muted loop autoPlay playsInline /> : <img className="absolute inset-0 h-full w-full object-cover" src={c.item.url} alt={c.item.name} />) : null}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/35" />
                                    <div className="relative z-10 flex items-start justify-between gap-2"><span className="truncate text-xs font-semibold drop-shadow">{screen.output_name}</span><span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-emerald-400" /></div>
                                    <span className="relative z-10 truncate text-[10px] text-slate-200 drop-shadow">{c ? c.item.name : screen.resolution}</span>
                                  </div>
                                  {editingBoard && isSel && <span className="absolute -bottom-2 -right-2 z-10 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-blue-600 shadow-md" onPointerDown={(e) => startResize(e, screen)} title="Dimensiones" />}
                                </div>
                              );
                            })}
                          </div>
                          {editingBoard && selectedScreen && (
                            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                              <div className="grid gap-4 lg:grid-cols-[minmax(180px,1fr)_2fr]">
                                <label className="grid gap-2"><span className="text-xs font-semibold text-slate-600">Nombre</span><input className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none" value={selectedScreen.output_name} readOnly /></label>
                                <div className="grid gap-3 md:grid-cols-4">
                                  <Slider label="X" value={nx(selectedScreen.x)} min={0} max={100 - nw(selectedScreen.width || 1920)} onChange={() => {}} />
                                  <Slider label="Y" value={ny(selectedScreen.y)} min={0} max={100 - nh(selectedScreen.height || 1080)} onChange={() => {}} />
                                  <Slider label="Ancho" value={nw(selectedScreen.width || 1920)} min={5} max={100 - nx(selectedScreen.x)} onChange={() => {}} />
                                  <Slider label="Alto" value={nh(selectedScreen.height || 1080)} min={5} max={100 - ny(selectedScreen.y)} onChange={() => {}} />
                                </div>
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </section>

                {/* Screens */}
                <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">Pantallas</p>
                    <h3 className="mt-1 text-lg font-semibold text-slate-900">Contenido y configuracion</h3>
                  </div>
                  <div className="flex gap-3 p-5">
                    {managerDetail.screens.map((screen) => {
                      const c = getScreenContent(managerDevice.device_id, screen.output_name);
                      const det = screen.is_detected && !screen.missing_since;
                      const on = isOnline(managerDevice);
                      return (
                        <div key={screen.output_name} className={`min-w-0 flex-1 rounded-lg border transition ${!on ? "border-slate-100 bg-slate-50 opacity-60" : det ? c ? "border-slate-200 bg-white" : "border-dashed border-slate-300 bg-slate-50" : "border-red-200 bg-red-50"}`}>
                          {det && c && <div className="aspect-[16/9] overflow-hidden rounded-t-lg bg-slate-100">{c.item.type === "video" ? <div className="relative h-full w-full"><video className="h-full w-full object-cover" src={c.item.url} muted preload="metadata" /><span className="absolute inset-0 grid place-items-center"><span className="grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white"><span className="material-symbols-outlined text-base">play_arrow</span></span></span></div> : <img className="h-full w-full object-cover" src={c.item.url} alt={c.item.name} loading="lazy" />}</div>}
                          <div className="p-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2"><span className={`material-symbols-outlined text-sm ${det ? "text-emerald-500" : "text-red-500"}`}>{det ? "check_circle" : "error"}</span><p className="truncate text-sm font-semibold text-slate-900">{screen.output_name}</p><span className="shrink-0 text-[10px] font-medium text-slate-400">{screen.resolution}</span></div>
                              {on && det && <button type="button" onClick={() => setAssignTarget({ deviceId: managerDevice.device_id, outputName: screen.output_name })} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${c ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50" : "bg-blue-600 text-white hover:bg-blue-700"}`}>{c ? "Cambiar" : "Asignar"}</button>}
                            </div>
                            {!det ? <p className="mt-1.5 text-xs font-medium text-red-500">Perdida {timeAgo(screen.missing_since || screen.last_reported_at)}</p> : c ? <div className="mt-2 flex items-center gap-2"><span className="min-w-0 truncate text-xs font-medium text-slate-600">{c.item.name}</span>{c.isDraft && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-700">Pendiente</span>}</div> : <p className="mt-1.5 text-xs font-medium text-slate-400">Sin contenido</p>}
                            {on && det && (
                              <div className="mt-3 border-t border-slate-100 pt-3 space-y-2">
                                <div className="flex items-center justify-center gap-1"><button type="button" onClick={() => handlePositionChange(managerDevice.device_id, screen.output_name, 0, -10)} className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50"><span className="material-symbols-outlined text-sm">keyboard_arrow_up</span></button></div>
                                <div className="flex items-center justify-center gap-1"><button type="button" onClick={() => handlePositionChange(managerDevice.device_id, screen.output_name, -10, 0)} className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50"><span className="material-symbols-outlined text-sm">keyboard_arrow_left</span></button><span className="text-[10px] text-slate-400 px-2">x:{screen.x}·y:{screen.y}</span><button type="button" onClick={() => handlePositionChange(managerDevice.device_id, screen.output_name, 10, 0)} className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50"><span className="material-symbols-outlined text-sm">keyboard_arrow_right</span></button></div>
                                <div className="flex items-center justify-center gap-1"><button type="button" onClick={() => handlePositionChange(managerDevice.device_id, screen.output_name, 0, 10)} className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50"><span className="material-symbols-outlined text-sm">keyboard_arrow_down</span></button></div>
                                <Select value={String(screen.rotation || 0)} options={[{ value: "0", label: "0° (H)" }, { value: "90", label: "90° (V)" }, { value: "180", label: "180°" }, { value: "270", label: "270°" }]} onChange={(v) => handleRotationChange(managerDevice.device_id, screen.id, Number(v))} />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Assign modal */}
      {assignTarget && (
        <AssignModal outputName={assignTarget.outputName} deviceId={assignTarget.deviceId} mediaItems={mediaItems}
          currentContent={(() => { const sc = getScreenContent(assignTarget.deviceId, assignTarget.outputName); if (!sc) return undefined; return { id: "", device_id: assignTarget.deviceId, target_key: assignTarget.outputName, content_type: sc.item.type as "image" | "video", content_url: sc.item.url, content_name: sc.item.name, fit_mode: "cover" as "contain" | "cover" | "center", created_at: "", updated_at: "" }; })()}
          onAssign={handleAssign} onClose={() => setAssignTarget(null)} />
      )}
    </div>
  );
}
