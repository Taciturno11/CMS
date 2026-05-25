import { useMemo, useRef, useState } from "react";
import { clientMockData } from "../../data/mock/clientMockData";
import { MaterialIcon, StatsCard, StatusBadge } from "../admin/adminShared";

export default function ClientPanel({ onLogout }) {
  const boardRef = useRef(null);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const [locations, setLocations] = useState(() => structuredClone(clientMockData.locations));
  const [selectedLocationId, setSelectedLocationId] = useState(clientMockData.locations[0]?.id || "");
  const [selectedScreenId, setSelectedScreenId] = useState(clientMockData.locations[0]?.layout[0]?.id || "");
  const [isEditingBoard, setIsEditingBoard] = useState(false);
  const [dragState, setDragState] = useState(null);
  const [locationMedia, setLocationMedia] = useState(() => {
    return Object.fromEntries(
      clientMockData.locations.map((location) => [
        location.id,
        [
          {
            id: `${location.id}-welcome`,
            name: `Promo ${location.name}`,
            type: "image",
            previewUrl: "",
            target: "Toda la sede",
            assignedScreenId: "all",
          },
        ],
      ]),
    );
  });

  const selectedLocation = useMemo(() => {
    return locations.find((location) => location.id === selectedLocationId) || locations[0];
  }, [locations, selectedLocationId]);

  const selectedScreen = selectedLocation?.layout.find((screen) => screen.id === selectedScreenId) || selectedLocation?.layout[0];
  const selectedLocationMedia = locationMedia[selectedLocation?.id] || [];

  const totals = useMemo(() => {
    const screens = locations.reduce((sum, location) => sum + location.layout.length, 0);
    const online = locations.reduce((sum, location) => sum + location.layout.filter((screen) => screen.status === "Online").length, 0);
    return { locations: locations.length, screens, online, offline: screens - online };
  }, [locations]);

  function updateSelectedLocation(updater) {
    setLocations((currentLocations) =>
      currentLocations.map((location) => {
        if (location.id !== selectedLocation.id) return location;

        const nextLocation = updater(location);
        const online = nextLocation.layout.filter((screen) => screen.status === "Online").length;
        return {
          ...nextLocation,
          screens: nextLocation.layout.length,
          online,
          offline: nextLocation.layout.length - online,
          status: nextLocation.layout.length - online > 0 ? "Revision" : "Operativa",
        };
      }),
    );
  }

  function updateScreen(screenId, patch) {
    updateSelectedLocation((location) => ({
      ...location,
      layout: location.layout.map((screen) => (screen.id === screenId ? { ...screen, ...patch } : screen)),
    }));
  }

  function addScreen() {
    const newId = `screen-${Date.now()}`;
    updateSelectedLocation((location) => ({
      ...location,
      layout: [
        ...location.layout,
        {
          id: newId,
          name: `Pantalla ${location.layout.length + 1}`,
          x: 38,
          y: 34,
          w: 24,
          h: 16,
          status: "Online",
          orientation: "Horizontal",
        },
      ],
    }));
    setSelectedScreenId(newId);
    setIsEditingBoard(true);
  }

  function deleteScreen(screenId) {
    const fallback = selectedLocation.layout.find((screen) => screen.id !== screenId);
    updateSelectedLocation((location) => ({
      ...location,
      layout: location.layout.filter((screen) => screen.id !== screenId),
    }));
    setSelectedScreenId(fallback?.id || "");
  }

  function startDrag(event, screen) {
    if (!isEditingBoard || !boardRef.current) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedScreenId(screen.id);
    setDragState({
      screenId: screen.id,
      rect: boardRef.current.getBoundingClientRect(),
      startX: event.clientX,
      startY: event.clientY,
      originalX: screen.x,
      originalY: screen.y,
      originalW: screen.w,
      originalH: screen.h,
      mode: "move",
    });
  }

  function startResize(event, screen) {
    if (!isEditingBoard || !boardRef.current) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedScreenId(screen.id);
    setDragState({
      screenId: screen.id,
      rect: boardRef.current.getBoundingClientRect(),
      startX: event.clientX,
      startY: event.clientY,
      originalX: screen.x,
      originalY: screen.y,
      originalW: screen.w,
      originalH: screen.h,
      mode: "resize",
    });
  }

  function handleDrag(event) {
    if (!dragState) return;

    const deltaX = ((event.clientX - dragState.startX) / dragState.rect.width) * 100;
    const deltaY = ((event.clientY - dragState.startY) / dragState.rect.height) * 100;

    if (dragState.mode === "resize") {
      updateScreen(dragState.screenId, {
        w: clamp(dragState.originalW + deltaX, 8, 100 - dragState.originalX),
        h: clamp(dragState.originalH + deltaY, 8, 100 - dragState.originalY),
      });
      return;
    }

    const nextX = dragState.originalX + deltaX;
    const nextY = dragState.originalY + deltaY;
    updateScreen(dragState.screenId, {
      x: clamp(nextX, 0, 100 - dragState.originalW),
      y: clamp(nextY, 0, 100 - dragState.originalH),
    });
  }

  function handleMediaUpload(event, type) {
    const file = event.target.files?.[0];
    if (!file) return;

    const newItem = {
      id: `media-${Date.now()}`,
      name: file.name,
      type,
      previewUrl: URL.createObjectURL(file),
      target: selectedScreen ? selectedScreen.name : "Toda la sede",
      assignedScreenId: selectedScreen?.id || "all",
    };

    setLocationMedia((current) => ({
      ...current,
      [selectedLocation.id]: [...(current[selectedLocation.id] || []), newItem],
    }));

    event.target.value = "";
  }

  function assignMedia(mediaId, assignedScreenId) {
    const targetScreen = selectedLocation.layout.find((screen) => screen.id === assignedScreenId);
    setLocationMedia((current) => ({
      ...current,
      [selectedLocation.id]: (current[selectedLocation.id] || []).map((item) =>
        item.id === mediaId
          ? {
              ...item,
              assignedScreenId,
              target: assignedScreenId === "all" ? "Toda la sede" : targetScreen?.name || "Pantalla",
            }
          : item,
      ),
    }));
  }

  function removeMedia(mediaId) {
    setLocationMedia((current) => ({
      ...current,
      [selectedLocation.id]: (current[selectedLocation.id] || []).filter((item) => item.id !== mediaId),
    }));
  }

  function getScreenMedia(screenId) {
    const screenMedia = [...selectedLocationMedia].reverse().find((item) => item.assignedScreenId === screenId);
    if (screenMedia) return screenMedia;

    return [...selectedLocationMedia].reverse().find((item) => item.assignedScreenId === "all");
  }

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-sm text-slate-900">
      <div className="grid min-h-screen xl:grid-cols-[310px_minmax(0,1fr)]">
        <aside className="border-r border-slate-200 bg-white">
          <div className="sticky top-0 grid max-h-screen content-start gap-5 overflow-y-auto px-4 py-5">
            <div className="border-b border-slate-100 pb-5">
              <img src="/unitek_logo.png" alt="Unitek" className="h-auto w-40 object-contain" />
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Portal cliente</p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{clientMockData.name}</h1>
              <div className="mt-3">
                <StatusBadge tone="success">{clientMockData.plan}</StatusBadge>
              </div>
            </div>

            <section>
              <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-950">Mis sedes</h2>
                <p className="mt-1 text-xs text-slate-500">Selecciona local para ver distribucion.</p>
              </div>
              <MaterialIcon className="text-blue-500">storefront</MaterialIcon>
            </div>

            <div className="grid gap-2">
              {locations.map((location) => (
                <button
                  key={location.id}
                  className={`rounded-md border p-3 text-left transition ${
                    selectedLocation.id === location.id ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white hover:border-blue-200 hover:bg-sky-50"
                  }`}
                  type="button"
                  onClick={() => {
                    setSelectedLocationId(location.id);
                    setSelectedScreenId(location.layout[0]?.id || "");
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-950">{location.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{location.address}</p>
                    </div>
                    <span className={`mt-0.5 h-2.5 w-2.5 rounded-full ${location.offline > 0 ? "bg-amber-500" : "bg-emerald-500"}`} />
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{location.online} online / {location.offline} offline</p>
                </button>
              ))}
            </div>
            </section>

            <section className="border-t border-slate-100 pt-5">
              <h2 className="font-semibold text-slate-950">Campanas</h2>
            <div className="mt-4 grid gap-2">
              {clientMockData.campaigns.map((campaign) => (
                <div key={campaign.id} className="rounded-md border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-950">{campaign.name}</p>
                    <StatusBadge tone={campaign.status === "Publicada" ? "success" : campaign.status === "Programada" ? "warning" : "neutral"}>
                      {campaign.status}
                    </StatusBadge>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{campaign.locations}</p>
                  <p className="mt-1 text-xs text-slate-400">{campaign.updatedAt}</p>
                </div>
              ))}
            </div>
            </section>

            <button className="mt-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-red-200 hover:text-red-700" type="button" onClick={onLogout}>
              Salir
            </button>
          </div>
        </aside>

        <main className="grid min-w-0 content-start gap-6 px-4 py-6 md:px-6">
          <input ref={imageInputRef} className="hidden" type="file" accept="image/*" onChange={(event) => handleMediaUpload(event, "image")} />
          <input ref={videoInputRef} className="hidden" type="file" accept="video/*" onChange={(event) => handleMediaUpload(event, "video")} />

          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Vista cliente</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Distribucion de pantallas</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={selectedLocation.offline > 0 ? "warning" : "success"}>{selectedLocation.name}</StatusBadge>
              <button
                className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${
                  isEditingBoard ? "bg-blue-600 text-white hover:bg-blue-700" : "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                }`}
                type="button"
                onClick={() => setIsEditingBoard((current) => !current)}
              >
                <MaterialIcon className="text-base">{isEditingBoard ? "done" : "edit"}</MaterialIcon>
                {isEditingBoard ? "Terminar edicion" : "Editar pizarra"}
              </button>
            </div>
          </header>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatsCard label="Sedes" value={totals.locations} supporting="Locales asociados" icon="storefront" tone="blue" />
            <StatsCard label="Pantallas" value={totals.screens} supporting="Total instaladas" icon="connected_tv" tone="sky" />
            <StatsCard label="Online" value={totals.online} supporting="Reportando ahora" icon="wifi" tone="emerald" />
            <StatsCard label="Offline" value={totals.offline} supporting="Requiere revision" icon="wifi_off" tone="amber" />
          </div>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Contenido por sede</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-950">{selectedLocation.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">Sube imagenes o videos y asigna a pantalla o sede completa.</p>
                </div>
                <div className="flex gap-2">
                  <button className="inline-flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100" type="button" onClick={() => imageInputRef.current?.click()}>
                    <MaterialIcon className="text-base">image</MaterialIcon>
                    Imagen
                  </button>
                  <button className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700" type="button" onClick={() => videoInputRef.current?.click()}>
                    <MaterialIcon className="text-base">movie</MaterialIcon>
                    Video
                  </button>
                </div>
              </div>

              <div className="grid gap-3 p-5">
                {selectedLocationMedia.map((item) => (
                  <div key={item.id} className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 md:grid-cols-[1fr_220px_auto] md:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <MaterialIcon className="text-blue-500">{item.type === "video" ? "movie" : "image"}</MaterialIcon>
                        <p className="truncate font-semibold text-slate-950">{item.name}</p>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">Asignado a: {item.target}</p>
                    </div>
                    <select
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400"
                      value={item.assignedScreenId}
                      onChange={(event) => assignMedia(item.id, event.target.value)}
                    >
                      <option value="all">Toda la sede</option>
                      {selectedLocation.layout.map((screen) => (
                        <option key={screen.id} value={screen.id}>
                          {screen.name}
                        </option>
                      ))}
                    </select>
                    <button className="rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50" type="button" onClick={() => removeMedia(item.id)}>
                      Quitar
                    </button>
                  </div>
                ))}

                {selectedLocationMedia.length === 0 ? (
                  <div className="rounded-md border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                    Sin contenido para esta sede.
                  </div>
                ) : null}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="grid h-full content-between gap-5">
                <div>
                  <div className="grid h-11 w-11 place-items-center rounded-lg bg-sky-50 text-blue-600">
                    <MaterialIcon>publish</MaterialIcon>
                  </div>
                  <h3 className="mt-4 font-semibold text-slate-950">Publicacion por sede</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    En version real, esta configuracion enviara contenido solo a players de {selectedLocation.name}.
                  </p>
                </div>
                <button className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700" type="button">
                  Publicar en esta sede
                  <MaterialIcon className="text-base">arrow_forward</MaterialIcon>
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Distribucion visual</p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">{selectedLocation.name}</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedLocation.address}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={selectedLocation.offline > 0 ? "warning" : "success"}>{selectedLocation.status}</StatusBadge>
                {isEditingBoard ? (
                  <button className="inline-flex items-center gap-2 rounded-md bg-slate-800 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-900" type="button" onClick={addScreen}>
                    <MaterialIcon className="text-base">add</MaterialIcon>
                    Agregar pantalla
                  </button>
                ) : null}
              </div>
            </div>

            <div className="p-5">
              <div
                ref={boardRef}
                className={`relative aspect-[16/9] overflow-hidden rounded-[18px] border bg-[#d8dbe0] shadow-inner ${
                  isEditingBoard ? "border-blue-300 ring-4 ring-blue-500/10" : "border-slate-300"
                }`}
                onPointerMove={handleDrag}
                onPointerUp={() => setDragState(null)}
                onPointerCancel={() => setDragState(null)}
              >
                <div className="absolute inset-5 rounded-[14px] border border-slate-400/50 bg-[#c9cdd3]" />
                <div className="absolute inset-x-[18%] bottom-[8%] h-2 rounded-full bg-slate-500/30" />
                <div className="absolute left-[4%] top-[6%] rounded-md bg-slate-700 px-2 py-1 text-xs font-semibold text-white shadow-sm">Entrada</div>
                <div className="absolute bottom-[6%] right-[5%] rounded-md bg-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-300">Caja</div>

                {selectedLocation.layout.map((screen) => {
                  const screenMedia = getScreenMedia(screen.id);

                  return (
                    <div
                      key={screen.id}
                      className={`absolute rounded-[10px] border p-1.5 shadow-lg transition ${isEditingBoard ? "cursor-move" : ""} ${
                        selectedScreen?.id === screen.id
                          ? "border-blue-400 ring-4 ring-blue-500/20"
                          : screen.status === "Online"
                            ? "border-slate-500"
                            : "border-amber-400"
                      }`}
                      style={{
                        left: `${screen.x}%`,
                        top: `${screen.y}%`,
                        width: `${screen.w}%`,
                        height: `${screen.h}%`,
                      }}
                      onPointerDown={(event) => startDrag(event, screen)}
                      onClick={() => setSelectedScreenId(screen.id)}
                    >
                      {isEditingBoard ? (
                        <button
                          className="absolute -right-2 -top-2 z-10 grid h-6 w-6 place-items-center rounded-full bg-red-600 text-white shadow-md transition hover:bg-red-700"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            deleteScreen(screen.id);
                          }}
                          title="Borrar pantalla"
                        >
                          <MaterialIcon className="text-sm">close</MaterialIcon>
                        </button>
                      ) : null}
                      <div className="relative flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-[7px] border border-slate-700 bg-gradient-to-b from-slate-800 to-slate-950 p-2 text-white">
                        {screenMedia?.previewUrl ? (
                          screenMedia.type === "video" ? (
                            <video className="absolute inset-0 h-full w-full object-cover" src={screenMedia.previewUrl} muted loop autoPlay playsInline />
                          ) : (
                            <img className="absolute inset-0 h-full w-full object-cover" src={screenMedia.previewUrl} alt={screenMedia.name} />
                          )
                        ) : null}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/35" />
                        <div className="relative z-10 flex items-start justify-between gap-2">
                          <span className="truncate text-xs font-semibold drop-shadow">{screen.name}</span>
                          <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${screen.status === "Online" ? "bg-emerald-400" : "bg-amber-400"}`} />
                        </div>
                        <span className="relative z-10 truncate text-[10px] text-slate-200 drop-shadow">
                          {screenMedia ? screenMedia.name : screen.orientation}
                        </span>
                      </div>
                      {isEditingBoard ? (
                        <span
                          className="absolute -bottom-2 -right-2 z-10 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-blue-600 shadow-md"
                          onPointerDown={(event) => startResize(event, screen)}
                          title="Cambiar dimensiones"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {isEditingBoard ? (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-950">Editor de pantalla</h3>
                      <p className="mt-1 text-xs text-slate-500">Arrastra en pizarra o ajusta valores.</p>
                    </div>
                    {selectedScreen ? (
                      <button className="rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50" type="button" onClick={() => deleteScreen(selectedScreen.id)}>
                        Borrar pantalla
                      </button>
                    ) : null}
                  </div>

                  {selectedScreen ? (
                    <div className="grid gap-4 lg:grid-cols-[minmax(180px,1fr)_2fr]">
                      <label className="grid gap-2">
                        <span className="text-xs font-semibold text-slate-600">Nombre</span>
                        <input
                          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400"
                          value={selectedScreen.name}
                          onChange={(event) => updateScreen(selectedScreen.id, { name: event.target.value })}
                        />
                      </label>

                      <div className="grid gap-3 md:grid-cols-4">
                        <Slider label="X" value={selectedScreen.x} min={0} max={94} onChange={(value) => updateScreen(selectedScreen.id, { x: value })} />
                        <Slider label="Y" value={selectedScreen.y} min={0} max={90} onChange={(value) => updateScreen(selectedScreen.id, { y: value })} />
                        <Slider label="Ancho" value={selectedScreen.w} min={12} max={55} onChange={(value) => updateScreen(selectedScreen.id, { w: value })} />
                        <Slider label="Alto" value={selectedScreen.h} min={10} max={55} onChange={(value) => updateScreen(selectedScreen.id, { h: value })} />
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">Agrega una pantalla para editar.</p>
                  )}
                </div>
              ) : null}

              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {selectedLocation.layout.map((screen) => (
                  <button
                    key={screen.id}
                    className={`rounded-md border p-3 text-left transition ${
                      selectedScreen?.id === screen.id ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-slate-50 hover:border-blue-200"
                    }`}
                    type="button"
                    onClick={() => setSelectedScreenId(screen.id)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-semibold text-slate-950">{screen.name}</p>
                      <span className={`h-2.5 w-2.5 rounded-full ${screen.status === "Online" ? "bg-emerald-500" : "bg-amber-500"}`} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{screen.orientation}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-slate-600">{screen.status}</p>
                      {isEditingBoard ? (
                        <span
                          className="rounded border border-red-200 bg-white px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                          onClick={(event) => {
                            event.stopPropagation();
                            deleteScreen(screen.id);
                          }}
                        >
                          Borrar
                        </span>
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

        </main>
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, onChange }) {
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

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
