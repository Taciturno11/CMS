import { useCallback, useEffect, useMemo, useState } from "react";
import type { Location } from "../../features/locations/locationApi";
import { listLocations } from "../../features/locations/locationApi";
import { getMyDevice, listMyDevices, updateMyDeviceContent, updateMyDeviceScreen, updateMyDeviceScreensLayout } from "../../features/devices/deviceApi";
import type { Device, DeviceContentAssignment, DeviceDetail, DeviceScreen } from "../../features/devices/types";
import type { MediaItem } from "../../features/media/types";
import { listMedia } from "../../features/media/mediaApi";
import Select from "../../components/ui/Select";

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

// ─── Helpers ───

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

function modeIcon(mode: string): string {
  if (mode === "videowall") return "dashboard";
  if (mode === "tv_live") return "live_tv";
  if (mode === "menu_digital") return "restaurant_menu";
  return "devices";
}

function getContentForScreen(screen: DeviceScreen, assignments: DeviceContentAssignment[]): DeviceContentAssignment | undefined {
  return assignments.find((a) => a.target_key === screen.output_name);
}

function ModeBadge({ mode }: { mode: string }) {
  const label = modeLabel(mode);
  const colors: Record<string, string> = {
    Videowall: "bg-sky-100 text-sky-700 ring-1 ring-sky-200",
    "TV Live": "bg-violet-100 text-violet-700 ring-1 ring-violet-200",
    "Menu Digital": "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${colors[label] || "bg-slate-100 text-slate-600 ring-1 ring-slate-200"}`}>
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
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Asignar contenido</p>
            <h3 className="mt-0.5 text-lg font-semibold text-slate-900">{outputName}</h3>
          </div>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Current content */}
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

        {/* Tabs */}
        <div className="mx-6 mt-4 flex gap-1 rounded-lg bg-slate-100 p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${
                tab === t.key
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <span className="material-symbols-outlined text-lg">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* Grid */}
        {filteredItems.length === 0 ? (
          <div className="mx-6 my-6 rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center text-sm text-slate-400">
            {mediaItems.length === 0
              ? "No hay archivos en tu biblioteca. Subi desde la pagina Contenido."
              : `No hay ${tab === "imagenes" ? "imagenes" : "videos"} en tu biblioteca.`}
          </div>
        ) : (
          <div className="mx-6 my-4 grid max-h-80 gap-3 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
            {filteredItems.map((item) => {
              const isSelected = selectedUrl === item.url;
              return (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => setSelectedUrl(item.url)}
                  className={`group relative overflow-hidden rounded-xl border text-left transition ${
                    isSelected
                      ? "border-blue-400 ring-2 ring-blue-500/30"
                      : "border-slate-200 hover:border-blue-200 hover:shadow-sm"
                  }`}
                >
                  {/* Preview */}
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    {item.type === "video" ? (
                      <div className="relative h-full w-full">
                        <video className="h-full w-full object-cover" src={item.url} muted preload="metadata" />
                        <span className="absolute inset-0 grid place-items-center">
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-black/40 text-white">
                            <span className="material-symbols-outlined text-lg">play_arrow</span>
                          </span>
                        </span>
                      </div>
                    ) : (
                      <img className="h-full w-full object-cover" src={item.url} alt={item.name} loading="lazy" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <span className={`material-symbols-outlined text-sm ${item.type === "video" ? "text-violet-500" : "text-sky-500"}`}>
                      {item.type === "video" ? "movie" : "image"}
                    </span>
                    <span className="min-w-0 truncate text-xs font-medium text-slate-700">{item.name}</span>
                    {isSelected && (
                      <span className="material-symbols-outlined ml-auto text-sm text-blue-600">check_circle</span>
                    )}
                  </div>

                  {/* Selected overlay */}
                  {isSelected && (
                    <span className="absolute inset-0 rounded-xl ring-2 ring-blue-500/40" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            Cancelar
          </button>
          <button type="button" disabled={!selectedUrl} onClick={handleAssign} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500">
            Asignar
          </button>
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
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [transmitting, setTransmitting] = useState<Record<string, boolean>>({});
  const [draftAssignments, setDraftAssignments] = useState<Record<string, Record<string, MediaItem>>>({});
  const [assignTarget, setAssignTarget] = useState<{ deviceId: string; outputName: string } | null>(null);

  // Initial load
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [locs, devs, media] = await Promise.all([listLocations(), listMyDevices(), listMedia()]);
        if (cancelled) return;
        setLocations(locs);
        setDevices(devs);
        setMediaItems(media);
        if (locs.length > 0) setSelectedLocationId(locs[0].id);
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Load device details when location changes
  const loadDetailsForLocation = useCallback(async (locationId: string) => {
    const locDevices = devices.filter((d) => d.location_id === locationId);
    if (locDevices.length === 0) return;

    setLoadingDetails(true);
    const results = await Promise.allSettled(locDevices.map((d) => getMyDevice(d.device_id)));

    const details: Record<string, DeviceDetail> = {};
    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        details[result.value.device_id] = result.value;
      }
    }
    setDeviceDetails((prev) => ({ ...prev, ...details }));
    setLoadingDetails(false);
  }, [devices]);

  useEffect(() => {
    if (!selectedLocationId) return;
    loadDetailsForLocation(selectedLocationId);
  }, [selectedLocationId, loadDetailsForLocation]);

  const selectedLocation = locations.find((l) => l.id === selectedLocationId) ?? locations[0];

  const locationDevices = useMemo(
    () => devices.filter((d) => d.location_id === selectedLocation?.id),
    [devices, selectedLocation?.id],
  );

  const onlineCount = locationDevices.filter((d) => isOnline(d)).length;
  const totalScreens = locationDevices.reduce((sum, d) => sum + ((d as Device & { screen_count?: number }).screen_count ?? 0), 0);

  function getScreenContent(deviceId: string, outputName: string) {
    const draft = draftAssignments[deviceId]?.[outputName];
    if (draft) return { item: draft, isDraft: true as const };

    const detail = deviceDetails[deviceId];
    if (!detail) return null;
    const assignment = getContentForScreen(
      detail.screens.find((s) => s.output_name === outputName)!,
      detail.content_assignments,
    );
    if (!assignment) return null;
    return { item: { name: assignment.content_name, type: assignment.content_type, url: assignment.content_url, size: 0 }, isDraft: false as const };
  }

  // Count occupied screens across all devices in this location
  const occupiedScreens = useMemo(() => {
    let count = 0;
    for (const device of locationDevices) {
      const detail = deviceDetails[device.device_id];
      if (!detail) continue;
      for (const screen of detail.screens) {
        if (draftAssignments[device.device_id]?.[screen.output_name]) {
          count++;
        } else if (getContentForScreen(screen, detail.content_assignments)) {
          count++;
        }
      }
    }
    return count;
  }, [locationDevices, deviceDetails, draftAssignments]);

  function handleAssign(deviceId: string, outputName: string, item: MediaItem) {
    setDraftAssignments((prev) => {
      const deviceDrafts = { ...(prev[deviceId] || {}) };
      deviceDrafts[outputName] = item;
      return { ...prev, [deviceId]: deviceDrafts };
    });
    setAssignTarget(null);
  }

  async function handleTransmit(deviceId: string) {
    const drafts = draftAssignments[deviceId];
    if (!drafts) return;

    setTransmitting((prev) => ({ ...prev, [deviceId]: true }));

    const detail = deviceDetails[deviceId];
    const existing = detail?.content_assignments ?? [];

    const updated: Array<{
      target_key: string;
      content_type: "image" | "video";
      content_url: string;
      content_name: string;
      fit_mode: "contain" | "cover" | "center";
    }> = Object.entries(drafts).map(([outputName, item]) => ({
      target_key: outputName,
      content_type: item.type as "image" | "video",
      content_url: item.url,
      content_name: item.name,
      fit_mode: "cover" as "contain" | "cover" | "center",
    }));

    // Merge with existing assignments not in draft
    for (const assignment of existing) {
      if (!drafts[assignment.target_key]) {
        updated.push({
          target_key: assignment.target_key,
          content_type: assignment.content_type,
          content_url: assignment.content_url,
          content_name: assignment.content_name,
          fit_mode: assignment.fit_mode,
        });
      }
    }

    const result = await updateMyDeviceContent(deviceId, { assignments: updated });
    if (result) {
      const refreshed = await getMyDevice(deviceId);
      if (refreshed) {
        setDeviceDetails((prev) => ({ ...prev, [deviceId]: refreshed }));
      }
      setDraftAssignments((prev) => {
        const next = { ...prev };
        delete next[deviceId];
        return next;
      });
    }
    setTransmitting((prev) => ({ ...prev, [deviceId]: false }));
  }

  async function handleRotationChange(deviceId: string, screenId: string, rotation: number) {
    const updated = await updateMyDeviceScreen(deviceId, screenId, rotation);
    if (updated) {
      const refreshed = await getMyDevice(deviceId);
      if (refreshed) {
        setDeviceDetails((prev) => ({ ...prev, [deviceId]: refreshed }));
      }
    }
  }

  async function handlePositionChange(deviceId: string, outputName: string, deltaX: number, deltaY: number) {
    const detail = deviceDetails[deviceId];
    if (!detail) return;
    const screens = detail.screens.map((s) => ({
      output_name: s.output_name,
      x: s.output_name === outputName ? s.x + deltaX : s.x,
      y: s.output_name === outputName ? s.y + deltaY : s.y,
    }));
    const updated = await updateMyDeviceScreensLayout(deviceId, screens);
    if (updated) {
      const refreshed = await getMyDevice(deviceId);
      if (refreshed) {
        setDeviceDetails((prev) => ({ ...prev, [deviceId]: refreshed }));
      }
    }
  }

  const sortedLocations = useMemo(
    () => [...locations].sort((a, b) => a.name.localeCompare(b.name)),
    [locations],
  );

  if (loading) {
    return <div className="flex items-center justify-center py-24"><p className="text-sm text-slate-500">Cargando sedes...</p></div>;
  }

  if (locations.length === 0) {
    return <div className="flex items-center justify-center py-24"><p className="text-sm text-slate-500">No hay sedes registradas.</p></div>;
  }

  return (
    <div className="space-y-6">
      {/* Location tabs */}
      <div className="flex items-center border-b border-slate-200">
        {sortedLocations.map((loc) => {
          const locDevices = devices.filter((d) => d.location_id === loc.id);
          const anyOnline = locDevices.some((d) => isOnline(d));
          const isSelected = loc.id === selectedLocationId;
          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => setSelectedLocationId(loc.id)}
              className={`flex items-center gap-2.5 border-b-2 px-5 py-3 text-sm font-semibold transition ${
                isSelected
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
              }`}
            >
              <span className="material-symbols-outlined text-lg">storefront</span>
              <span>{loc.name}</span>
              <span className={`h-2 w-2 rounded-full ${anyOnline ? "bg-emerald-500" : "bg-red-500"}`} />
            </button>
          );
        })}
      </div>

      {/* Location summary */}
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-900">{selectedLocation.name}</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                onlineCount === 0
                  ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                  : onlineCount === locationDevices.length && locationDevices.length > 0
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
              }`}
            >
              {locationDevices.length === 0 ? "Sin equipos" : onlineCount === 0 ? "Sin conexion" : onlineCount === locationDevices.length ? "Operativa" : "Parcial"}
            </span>
          </div>
          <div className="flex items-center gap-5 text-sm">
            <div className="text-center">
              <p className="text-lg font-semibold text-slate-900">{totalScreens}</p>
              <p className="text-[10px] font-medium text-slate-400">Pantallas</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-semibold text-emerald-600">{occupiedScreens}</p>
              <p className="text-[10px] font-medium text-slate-400">Ocupadas</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-semibold text-slate-400">{totalScreens - occupiedScreens}</p>
              <p className="text-[10px] font-medium text-slate-400">Vacias</p>
            </div>
          </div>
        </div>
        <p className="mt-1.5 text-sm text-slate-500">{selectedLocation.address || "Sin direccion registrada"}</p>
      </div>

      {/* Device cards */}
      <div className="space-y-4">
        {locationDevices.length === 0 && !loadingDetails && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-400">
            No hay equipos vinculados a esta sede.
          </div>
        )}

        {loadingDetails && locationDevices.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-400">
            Cargando detalles de equipos...
          </div>
        )}

        {locationDevices.map((device) => {
          const online = isOnline(device);
          const detail = deviceDetails[device.device_id];
          const deviceDrafts = draftAssignments[device.device_id];
          const hasDrafts = deviceDrafts && Object.keys(deviceDrafts).length > 0;

          return (
            <div
              key={device.device_id}
              className={`rounded-xl border shadow-sm ${online ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50"}`}
            >
              {/* Device header */}
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-50 text-blue-600">
                    <span className="material-symbols-outlined text-xl">{modeIcon(device.mode)}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{device.device_id.slice(0, 20)}</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <ModeBadge mode={device.mode} />
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    online
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-red-50 text-red-700 ring-1 ring-red-200"
                  }`}
                >
                  {online ? "Online" : "Offline"}
                </span>
              </div>

              {/* Device diagnostic info */}
              {detail && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-slate-100 px-5 py-2.5 text-[11px] font-medium text-slate-400">
                  <span>Ultimo visto: {timeAgo(device.last_seen_at)}</span>
                  {device.local_ip && <span>IP: {device.local_ip}</span>}
                  {device.agent_version && <span>v{device.agent_version}</span>}
                  {device.os_info && <span>{device.os_info}</span>}
                </div>
              )}

              {/* Mini board */}
              {detail && detail.screens.length > 0 && online && (() => {
                const detected = detail.screens.filter((s) => s.is_detected && !s.missing_since);
                if (detected.length === 0) return null;
                const minX = Math.min(...detected.map((s) => s.x));
                const minY = Math.min(...detected.map((s) => s.y));
                const maxX = Math.max(...detected.map((s) => s.x + (s.width || 1920)));
                const maxY = Math.max(...detected.map((s) => s.y + (s.height || 1080)));
                const totalW = maxX - minX || 1920;
                const totalH = maxY - minY || 1080;
                return (
                  <div className="border-t border-slate-100 px-5 py-3">
                    <div className="relative mx-auto overflow-hidden rounded-lg bg-slate-900" style={{ maxWidth: 400, aspectRatio: `${totalW} / ${totalH}` }}>
                      {detected.map((screen) => {
                        const content = getScreenContent(device.device_id, screen.output_name);
                        const left = ((screen.x - minX) / totalW) * 100;
                        const top = ((screen.y - minY) / totalH) * 100;
                        const w = ((screen.width || 1920) / totalW) * 100;
                        const h = ((screen.height || 1080) / totalH) * 100;
                        return (
                          <div
                            key={screen.output_name}
                            className="absolute flex flex-col items-center justify-center overflow-hidden rounded border border-slate-600 bg-slate-800 p-1"
                            style={{
                              left: `${left}%`,
                              top: `${top}%`,
                              width: `${w}%`,
                              height: `${h}%`,
                              transform: screen.rotation ? `rotate(${screen.rotation}deg)` : undefined,
                            }}
                            title={`${screen.output_name} — ${screen.resolution}`}
                          >
                            {content && content.isDraft === false && content.item.url ? (
                              content.item.type === "video" ? (
                                <video className="absolute inset-0 h-full w-full object-cover opacity-30" src={content.item.url} muted preload="metadata" />
                              ) : (
                                <img className="absolute inset-0 h-full w-full object-cover opacity-30" src={content.item.url} alt={content.item.name} />
                              )
                            ) : null}
                            <span className="relative z-10 truncate text-[9px] font-bold text-white drop-shadow">{screen.output_name}</span>
                            {content && (
                              <span className="relative z-10 mt-0.5 truncate text-[7px] text-slate-300">{content.item.name}{content.isDraft ? " ⚠" : ""}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Screens */}
              {detail ? (
                <div className="flex gap-3 p-5">
                  {detail.screens.length === 0 && (
                    <p className="w-full text-center text-sm text-slate-400">Este equipo no tiene pantallas detectadas.</p>
                  )}
                  {detail.screens.map((screen) => {
                    const screenContent = getScreenContent(device.device_id, screen.output_name);
                    const detected = screen.is_detected && !screen.missing_since;
                    return (
                      <div
                        key={screen.output_name}
                        className={`min-w-0 flex-1 rounded-lg border transition ${
                          !online
                            ? "border-slate-100 bg-slate-50 opacity-60"
                            : detected
                              ? screenContent
                                ? "border-slate-200 bg-white"
                                : "border-dashed border-slate-300 bg-slate-50"
                              : "border-red-200 bg-red-50"
                        }`}
                      >
                        {/* Preview thumbnail */}
                        {detected && screenContent && (
                          <div className="aspect-[16/9] overflow-hidden rounded-t-lg bg-slate-100">
                            {screenContent.item.type === "video" ? (
                              <div className="relative h-full w-full">
                                <video className="h-full w-full object-cover" src={screenContent.item.url} muted preload="metadata" />
                                <span className="absolute inset-0 grid place-items-center">
                                  <span className="grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white">
                                    <span className="material-symbols-outlined text-base">play_arrow</span>
                                  </span>
                                </span>
                              </div>
                            ) : (
                              <img className="h-full w-full object-cover" src={screenContent.item.url} alt={screenContent.item.name} loading="lazy" />
                            )}
                          </div>
                        )}

                        <div className="p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className={`material-symbols-outlined text-sm ${detected ? "text-emerald-500" : "text-red-500"}`}>
                                {detected ? "check_circle" : "error"}
                              </span>
                              <p className="truncate text-sm font-semibold text-slate-900">{screen.output_name}</p>
                              <span className="shrink-0 text-[10px] font-medium text-slate-400">{screen.resolution}</span>
                            </div>

                            {online && detected && (
                              <button
                                type="button"
                                onClick={() => setAssignTarget({ deviceId: device.device_id, outputName: screen.output_name })}
                                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                  screenContent
                                    ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                    : "bg-blue-600 text-white hover:bg-blue-700"
                                }`}
                              >
                                {screenContent ? "Cambiar" : "Asignar"}
                              </button>
                            )}
                          </div>

                          {!detected ? (
                            <p className="mt-1.5 text-xs font-medium text-red-500">
                              Perdida {timeAgo(screen.missing_since || screen.last_reported_at)}
                            </p>
                          ) : screenContent ? (
                            <div className="mt-2 flex items-center gap-2">
                              <span className="min-w-0 truncate text-xs font-medium text-slate-600">{screenContent.item.name}</span>
                              {screenContent.isDraft && (
                                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-700">
                                  Pendiente
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="mt-1.5 text-xs font-medium text-slate-400">Sin contenido</p>
                          )}

                          {online && detected && (
                            <div className="mt-3 border-t border-slate-100 pt-3">
                              <div className="mb-2 flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handlePositionChange(device.device_id, screen.output_name, 0, -10)}
                                  className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                                  title="Mover arriba"
                                >
                                  <span className="material-symbols-outlined text-sm">keyboard_arrow_up</span>
                                </button>
                              </div>
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handlePositionChange(device.device_id, screen.output_name, -10, 0)}
                                  className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                                  title="Mover izquierda"
                                >
                                  <span className="material-symbols-outlined text-sm">keyboard_arrow_left</span>
                                </button>
                                <span className="flex items-center gap-0.5 text-[10px] text-slate-400">
                                  <span>x:{screen.x}</span>
                                  <span className="text-slate-300">·</span>
                                  <span>y:{screen.y}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handlePositionChange(device.device_id, screen.output_name, 10, 0)}
                                  className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                                  title="Mover derecha"
                                >
                                  <span className="material-symbols-outlined text-sm">keyboard_arrow_right</span>
                                </button>
                              </div>
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handlePositionChange(device.device_id, screen.output_name, 0, 10)}
                                  className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                                  title="Mover abajo"
                                >
                                  <span className="material-symbols-outlined text-sm">keyboard_arrow_down</span>
                                </button>
                              </div>
                              <div className="mt-2">
                                <Select
                                  value={String(screen.rotation || 0)}
                                  options={[
                                    { value: "0", label: "0° (Horizontal)" },
                                    { value: "90", label: "90° (Vertical)" },
                                    { value: "180", label: "180°" },
                                    { value: "270", label: "270°" },
                                  ]}
                                  onChange={(value) => handleRotationChange(device.device_id, screen.id, Number(value))}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-5 text-center text-sm text-slate-400">
                  Cargando pantallas...
                </div>
              )}

              {/* Transmitir button */}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
                {draftAssignments[device.device_id] && Object.keys(draftAssignments[device.device_id]).length > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    {Object.keys(draftAssignments[device.device_id]).length} pendiente{Object.keys(draftAssignments[device.device_id]).length > 1 ? "s" : ""}
                  </span>
                )}
                <button
                  type="button"
                  disabled={transmitting[device.device_id] || !draftAssignments[device.device_id] || Object.keys(draftAssignments[device.device_id]).length === 0}
                  onClick={() => handleTransmit(device.device_id)}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  {transmitting[device.device_id] ? (
                    <>
                      <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                      Transmitiendo...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">cell_tower</span>
                      Transmitir
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Assign modal */}
      {assignTarget && (
        <AssignModal
          outputName={assignTarget.outputName}
          deviceId={assignTarget.deviceId}
          mediaItems={mediaItems}
          currentContent={(() => {
            const screenContent = getScreenContent(assignTarget.deviceId, assignTarget.outputName);
            if (!screenContent) return undefined;
            return {
              id: "",
              device_id: assignTarget.deviceId,
              target_key: assignTarget.outputName,
              content_type: screenContent.item.type as "image" | "video",
              content_url: screenContent.item.url,
              content_name: screenContent.item.name,
              fit_mode: "cover" as "contain" | "cover" | "center",
              created_at: "",
              updated_at: "",
            };
          })()}
          onAssign={handleAssign}
          onClose={() => setAssignTarget(null)}
        />
      )}
    </div>
  );
}
