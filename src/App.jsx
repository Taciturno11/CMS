import { useEffect, useMemo, useRef, useState } from "react";
import PlayerView from "./components/PlayerView";
import { fetchServerConfig, pushStateToServer, subscribeToServerConfig } from "./lib/configApi";
import {
  cloneState,
  defaultState,
  mergeState,
  normalizeMediaItems,
  PLAYER_POLL_INTERVAL_MS,
  sanitizeRotationSeconds,
  STORAGE_KEY,
} from "./lib/defaultState";

const THEME_STORAGE_KEY = "digital-signage-theme";

function getCurrentMode() {
  const params = new URLSearchParams(window.location.search);
  return params.get("mode") === "player" ? "player" : "panel";
}

function loadInitialState() {
  try {
    const rawState = window.localStorage.getItem(STORAGE_KEY);
    if (!rawState) {
      return cloneState(defaultState);
    }

    return mergeState(JSON.parse(rawState));
  } catch {
    return cloneState(defaultState);
  }
}

function createEmptyMenuItem() {
  return {
    tag: "Nuevo",
    title: "Nuevo producto",
    description: "Describe aqui el producto o la promocion.",
    price: "S/ 0.00",
  };
}

function MaterialIcon({ children, className = "" }) {
  return <span className={`material-symbols-outlined ${className}`}>{children}</span>;
}

function textInputClasses() {
  return "app-input w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-950 focus:ring-4 focus:ring-slate-200";
}

function NavItem({ icon, label, active = false }) {
  return (
    <button
      className={`app-nav-item flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
        active
          ? "bg-slate-950 text-white shadow-sm"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
      }`}
      type="button"
    >
      <MaterialIcon className={active ? "text-white" : "text-slate-500"}>{icon}</MaterialIcon>
      <span className="font-medium">{label}</span>
    </button>
  );
}

function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`app-field grid gap-2 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        {hint ? <span className="text-xs text-slate-400">{hint}</span> : null}
      </div>
      {children}
    </label>
  );
}

function SectionCard({ eyebrow, title, description, actions, children, className = "" }) {
  return (
    <section className={`app-card rounded-2xl border border-slate-200 bg-white p-6 shadow-sm ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          {eyebrow ? (
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{eyebrow}</span>
          ) : null}
          <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950">{title}</h3>
          {description ? <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p> : null}
        </div>
        {actions}
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

function StatusBadge({ children, tone = "neutral" }) {
  const tones = {
    neutral: "bg-slate-100 text-slate-600",
    success: "bg-emerald-100 text-emerald-700",
    warning: "bg-amber-100 text-amber-700",
    dark: "bg-slate-950 text-white",
  };

  return (
    <span className={`app-status-badge inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${tones[tone]}`}>
      {children}
    </span>
  );
}

function ToggleField({ label, description, checked, onChange }) {
  return (
    <label className="app-toggle flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
      <div>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {description ? <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span> : null}
      </div>
      <span className={`relative mt-0.5 inline-flex h-6 w-11 rounded-full transition ${checked ? "bg-slate-950" : "bg-slate-300"}`}>
        <input className="sr-only" type="checkbox" checked={checked} onChange={onChange} />
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "left-5.5" : "left-0.5"}`} />
      </span>
    </label>
  );
}

function StatsCard({ label, value, supporting }) {
  return (
    <div className="app-stat flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{label}</p>
        {supporting ? <p className="mt-1 text-xs leading-5 text-slate-500">{supporting}</p> : null}
      </div>
      <h3 className="shrink-0 text-2xl font-semibold tracking-tight text-slate-950">{value}</h3>
    </div>
  );
}

function getMediaSourceLabel(item) {
  if (typeof item?.src !== "string" || item.src.length === 0) {
    return "Sin ruta definida";
  }

  if (item.src.startsWith("data:")) {
    return item.type === "video" ? "Video cargado desde esta PC" : "Imagen cargada desde esta PC";
  }

  return item.src;
}

function MediaLibraryItem({ item, index, active = false, onPreview, onRemove }) {
  return (
    <article className="app-card rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-sm font-semibold text-slate-950">{item.name}</h4>
            <StatusBadge tone={active ? "dark" : "neutral"}>{active ? "En preview" : `Medio ${index + 1}`}</StatusBadge>
            <StatusBadge tone="neutral">{item.type === "video" ? "Video" : "Imagen"}</StatusBadge>
          </div>
          <p className="mt-2 break-all text-xs leading-5 text-slate-500">{getMediaSourceLabel(item)}</p>
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <button
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            type="button"
            onClick={onPreview}
          >
            Ver
          </button>
          <button
            className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
            type="button"
            onClick={onRemove}
          >
            Quitar
          </button>
        </div>
      </div>
    </article>
  );
}

function ContentSceneItem({ scene, onEdit, onToggle }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-sm font-semibold text-slate-950">{scene.name}</h4>
            <StatusBadge tone={scene.enabled ? "success" : "neutral"}>{scene.enabled ? "Activa" : "Pausada"}</StatusBadge>
          </div>
          <p className="mt-2 text-xs uppercase tracking-[0.18em] text-slate-400">{scene.type}</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">{scene.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{scene.meta}</span>
            <span className="text-slate-300">•</span>
            <span>{scene.duration}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <button
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            type="button"
            onClick={onToggle}
          >
            {scene.enabled ? "Pausar" : "Activar"}
          </button>
          <button
            className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
            type="button"
            onClick={onEdit}
          >
            Editar
          </button>
        </div>
      </div>
    </article>
  );
}

function SceneCard({ scene, onEdit, onToggle }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <MaterialIcon>{scene.icon}</MaterialIcon>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-semibold text-slate-950">{scene.name}</h4>
              <StatusBadge tone={scene.enabled ? "success" : "neutral"}>{scene.enabled ? "Activa" : "Pausada"}</StatusBadge>
              <StatusBadge tone="neutral">{scene.type}</StatusBadge>
            </div>
            <p className="max-w-3xl text-sm leading-6 text-slate-500">{scene.summary}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{scene.meta}</span>
              <span className="text-slate-300">•</span>
              <span>{scene.duration}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <button
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            type="button"
            onClick={onToggle}
          >
            {scene.enabled ? "Desactivar" : "Activar"}
          </button>
          <button
            className="rounded-xl bg-slate-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
            type="button"
            onClick={onEdit}
          >
            Editar
          </button>
        </div>
      </div>
    </article>
  );
}

function Drawer({ title, description, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 p-4 backdrop-blur-[1px]">
      <aside className="panel-scrollbar flex h-full w-full max-w-[480px] flex-col overflow-y-auto rounded-[28px] border border-slate-200 bg-white shadow-2xl">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Editor</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{title}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
            </div>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
              type="button"
              onClick={onClose}
            >
              <MaterialIcon>close</MaterialIcon>
            </button>
          </div>
        </header>

        <div className="grid gap-5 px-6 py-6">{children}</div>
      </aside>
    </div>
  );
}

function CreationModal({ onClose, onPick }) {
  const options = [
    {
      key: "hero",
      icon: "photo",
      title: "Actualizar portada principal",
      description: "Edita la promo destacada, imagen principal, precio y mensaje secundario.",
    },
    {
      key: "menu",
      icon: "restaurant_menu",
      title: "Agregar producto al menu",
      description: "Crea un nuevo item dentro del tablero de productos y abre su editor.",
    },
    {
      key: "video",
      icon: "smart_display",
      title: "Configurar video promocional",
      description: "Define la ruta local o URL del video y ajusta el texto de apoyo.",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-3xl rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Nuevo contenido</p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Elige que deseas crear o editar</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Este MVP trabaja con tres bloques principales. Selecciona una accion clara para evitar saltos innecesarios en la interfaz.
            </p>
          </div>
          <button
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
            type="button"
            onClick={onClose}
          >
            <MaterialIcon>close</MaterialIcon>
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {options.map((option) => (
            <button
              key={option.key}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-left transition hover:border-slate-300 hover:bg-white hover:shadow-sm"
              type="button"
              onClick={() => onPick(option.key)}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <MaterialIcon>{option.icon}</MaterialIcon>
              </div>
              <h4 className="mt-4 text-base font-semibold text-slate-950">{option.title}</h4>
              <p className="mt-2 text-sm leading-6 text-slate-500">{option.description}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const isPlayerMode = getCurrentMode() === "player";
  const [state, setState] = useState(loadInitialState);
  const [liveState, setLiveState] = useState(loadInitialState);
  const [saveStatus, setSaveStatus] = useState("Borrador local");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEditor, setSelectedEditor] = useState("hero");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isCreationModalOpen, setIsCreationModalOpen] = useState(false);
  const [previewSceneIndex, setPreviewSceneIndex] = useState(0);
  const [livePreviewSceneIndex, setLivePreviewSceneIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState("live");
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) || "light";
    } catch {
      return "light";
    }
  });
  const saveTimerRef = useRef(null);
  const pollTimerRef = useRef(null);
  const isBootstrappedRef = useRef(false);
  const skipNextSyncRef = useRef(false);
  const lastSyncedStateRef = useRef("");
  const imageUploadInputRef = useRef(null);
  const videoUploadInputRef = useRef(null);

  const playerUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", "player");
    return url.toString();
  }, []);

  const mediaItems = useMemo(() => {
    return normalizeMediaItems(state.settings.mediaItems || state.settings.galleryImages, { fallbackToDefaults: false });
  }, [state.settings.galleryImages, state.settings.mediaItems]);

  const liveMediaItems = useMemo(() => {
    return normalizeMediaItems(liveState.settings.mediaItems || liveState.settings.galleryImages, { fallbackToDefaults: false });
  }, [liveState.settings.galleryImages, liveState.settings.mediaItems]);

  const previewState = previewMode === "live" ? liveState : state;
  const previewMediaItems = previewMode === "live" ? liveMediaItems : mediaItems;

  useEffect(() => {
    document.body.classList.toggle("player-mode", isPlayerMode);
    return () => document.body.classList.remove("player-mode");
  }, [isPlayerMode]);

  useEffect(() => {
    document.body.classList.toggle("theme-dark", theme === "dark");
    document.body.classList.toggle("theme-light", theme === "light");
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);

    return () => {
      document.body.classList.remove("theme-dark");
      document.body.classList.remove("theme-light");
    };
  }, [theme]);

  useEffect(() => {
    if (mediaItems.length === 0) {
      setPreviewSceneIndex(0);
      return;
    }

    setPreviewSceneIndex((currentIndex) => Math.min(currentIndex, mediaItems.length - 1));
  }, [mediaItems.length]);

  useEffect(() => {
    if (liveMediaItems.length === 0) {
      setLivePreviewSceneIndex(0);
      return;
    }

    setLivePreviewSceneIndex((currentIndex) => Math.min(currentIndex, liveMediaItems.length - 1));
  }, [liveMediaItems.length]);

  useEffect(() => {
    let isCancelled = false;

    async function bootstrap() {
      const serverState = await fetchServerConfig();
      if (isCancelled) {
        return;
      }

      if (serverState && Object.keys(serverState).length > 0) {
        const mergedState = mergeState(serverState);
        const serializedState = JSON.stringify(mergedState);
        skipNextSyncRef.current = true;
        lastSyncedStateRef.current = serializedState;
        setState(mergedState);
        setLiveState(mergedState);
        window.localStorage.setItem(STORAGE_KEY, serializedState);
        setSaveStatus("Live cargado");
      }

      isBootstrappedRef.current = true;
    }

    void bootstrap();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isBootstrappedRef.current || isPlayerMode) {
      return;
    }

    const serializedState = JSON.stringify(state);

    // El panel trabaja sobre un borrador local.
    window.localStorage.setItem(STORAGE_KEY, serializedState);
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return undefined;
    }

    setSaveStatus(serializedState === lastSyncedStateRef.current ? "Live sincronizado" : "Borrador local");
    return undefined;
  }, [isPlayerMode, state]);

  useEffect(() => {
    const unsubscribe = subscribeToServerConfig((serverState) => {
      if (!serverState || Object.keys(serverState).length === 0) {
        return;
      }

      const mergedState = mergeState(serverState);
      const applyState = (updater) => {
        if (isPlayerMode) {
          setState(updater);
          return;
        }

        setLiveState(updater);
      };

      applyState((currentState) => {
        if (JSON.stringify(currentState) === JSON.stringify(mergedState)) {
          return currentState;
        }

        return mergedState;
      });
    });

    pollTimerRef.current = window.setInterval(async () => {
      const serverState = await fetchServerConfig();
      if (!serverState || Object.keys(serverState).length === 0) {
        return;
      }

      const mergedState = mergeState(serverState);
      const applyState = (updater) => {
        if (isPlayerMode) {
          setState(updater);
          return;
        }

        setLiveState(updater);
      };

      applyState((currentState) => {
        if (JSON.stringify(currentState) === JSON.stringify(mergedState)) {
          return currentState;
        }

        return mergedState;
      });
    }, PLAYER_POLL_INTERVAL_MS);

    return () => {
      unsubscribe();
      window.clearInterval(pollTimerRef.current);
    };
  }, [isPlayerMode]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsCreationModalOpen(false);
        setIsEditorOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function updateState(producer) {
    setState((currentState) => producer(cloneState(currentState)));
    setSaveStatus("Borrador local");
  }

  async function publishLive() {
    const nextLiveState = cloneState(state);
    nextLiveState.meta = {
      ...(nextLiveState.meta || {}),
      liveUpdatedAt: Date.now(),
    };

    setSaveStatus("Publicando live...");
    const didSave = await pushStateToServer(nextLiveState);

    if (!didSave) {
      setSaveStatus("Error publicando live");
      return;
    }

    const mergedState = mergeState(nextLiveState);
    const serializedState = JSON.stringify(mergedState);
    lastSyncedStateRef.current = serializedState;
    skipNextSyncRef.current = true;
    setState(mergedState);
    setLiveState(mergedState);
    setSaveStatus("Live sincronizado");
  }

  function updateMenuItem(index, field, value) {
    updateState((nextState) => {
      nextState.menu.items[index][field] = value;
      return nextState;
    });
  }

  function handleImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      updateState((nextState) => {
        nextState.hero.imageSrc = typeof reader.result === "string" ? reader.result : nextState.hero.imageSrc;
        return nextState;
      });
    });
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function handlePlaylistUpload(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const itemType = file.type.startsWith("video/") ? "video" : "image";
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result !== "string") {
        return;
      }

      const nextItem = {
        id: `media-${Date.now()}`,
        type: itemType,
        src: reader.result,
        name: file.name,
      };

      updateState((nextState) => {
        const nextMediaItems = [...normalizeMediaItems(nextState.settings.mediaItems, { fallbackToDefaults: false }), nextItem];
        nextState.settings.mediaItems = nextMediaItems;
        nextState.settings.galleryImages = nextMediaItems.filter((item) => item.type === "image").map((item) => item.src);
        nextState.settings.showGallery = nextMediaItems.length > 0;
        return nextState;
      });

      setPreviewSceneIndex(mediaItems.length);
    });

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function removeMediaItem(itemId) {
    updateState((nextState) => {
      const nextMediaItems = normalizeMediaItems(nextState.settings.mediaItems, { fallbackToDefaults: false }).filter((item) => item.id !== itemId);
      nextState.settings.mediaItems = nextMediaItems;
      nextState.settings.galleryImages = nextMediaItems.filter((item) => item.type === "image").map((item) => item.src);
      nextState.settings.showGallery = nextMediaItems.length > 0;
      return nextState;
    });
  }

  function openEditor(editorKey) {
    setSelectedEditor(editorKey);
    setIsEditorOpen(true);
  }

  function handleCreationChoice(optionKey) {
    setIsCreationModalOpen(false);

    if (optionKey === "menu") {
      updateState((next) => {
        next.menu.items.push(createEmptyMenuItem());
        return next;
      });
    }

    openEditor(optionKey);
  }

  function toggleScene(sceneKey) {
    const settingKeyByScene = {
      gallery: "showGallery",
      hero: "showHero",
      menu: "showMenu",
      video: "showVideo",
    };

    updateState((next) => {
      const settingKey = settingKeyByScene[sceneKey];
      next.settings[settingKey] = !next.settings[settingKey];
      return next;
    });
  }

  const scenes = useMemo(() => {
    return [
      {
        editorKey: "gallery",
        icon: "collections",
        name: "Galeria de imagenes",
        type: "Galeria",
        enabled: state.settings.showGallery,
        duration: `${state.settings.galleryImages.length} imagenes`,
        summary: "Rotacion simple de imagenes a pantalla completa.",
        meta: "prueba1.png, prueba2.png",
      },
      {
        editorKey: "hero",
        icon: "photo",
        name: state.hero.title || "Portada principal",
        type: "Portada",
        enabled: state.settings.showHero,
        duration: "Escena fija",
        summary: state.hero.subtitle || "Promo principal pensada para distancia larga.",
        meta: state.hero.price || "Sin precio definido",
      },
      {
        editorKey: "menu",
        icon: "restaurant_menu",
        name: state.menu.title || "Menu principal",
        type: "Menu",
        enabled: state.settings.showMenu,
        duration: `${state.menu.items.length} productos`,
        summary: state.menu.subtitle || "Bloque de productos y promociones.",
        meta: state.menu.bannerLabel || "Banner comercial",
      },
      {
        editorKey: "video",
        icon: "smart_display",
        name: state.video.title || "Video promocional",
        type: "Video",
        enabled: state.settings.showVideo,
        duration: "Reproduccion en bucle",
        summary: state.video.description || "Escena multimedia opcional.",
        meta: state.video.src || "Sin ruta de video definida",
      },
    ];
  }, [state]);

  const filteredScenes = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    if (!normalizedSearch) {
      return scenes;
    }

    return scenes.filter((scene) => {
      return (
        scene.name.toLowerCase().includes(normalizedSearch) ||
        scene.type.toLowerCase().includes(normalizedSearch) ||
        scene.summary.toLowerCase().includes(normalizedSearch) ||
        scene.meta.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [scenes, searchTerm]);

  const filteredMediaItems = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    if (!normalizedSearch) {
      return mediaItems;
    }

    return mediaItems.filter((item) => {
      return item.name.toLowerCase().includes(normalizedSearch) || item.type.toLowerCase().includes(normalizedSearch);
    });
  }, [mediaItems, searchTerm]);

  const activeScenes = scenes.filter((scene) => scene.enabled).length;
  const activeMediaItems = state.settings.showGallery ? mediaItems.length : 0;
  const saveTone = saveStatus.includes("Sincronizado")
    ? "success"
    : saveStatus.includes("Guardando")
      ? "warning"
      : "neutral";

  function renderEditorContent() {
    if (selectedEditor === "hero") {
      return (
        <>
          <Field label="Etiqueta superior">
            <input
              className={textInputClasses()}
              value={state.hero.kicker}
              onChange={(event) =>
                updateState((next) => {
                  next.hero.kicker = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <Field label="Titulo principal">
            <input
              className={textInputClasses()}
              value={state.hero.title}
              onChange={(event) =>
                updateState((next) => {
                  next.hero.title = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <Field label="Subtitulo" hint="Hasta 2 lineas recomendadas">
            <textarea
              className={`${textInputClasses()} min-h-28`}
              value={state.hero.subtitle}
              onChange={(event) =>
                updateState((next) => {
                  next.hero.subtitle = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Badge comercial">
              <input
                className={textInputClasses()}
                value={state.hero.offerBadge}
                onChange={(event) =>
                  updateState((next) => {
                    next.hero.offerBadge = event.target.value;
                    return next;
                  })
                }
              />
            </Field>

            <Field label="Precio destacado">
              <input
                className={textInputClasses()}
                value={state.hero.price}
                onChange={(event) =>
                  updateState((next) => {
                    next.hero.price = event.target.value;
                    return next;
                  })
                }
              />
            </Field>
          </div>

          <Field label="Nota secundaria">
            <input
              className={textInputClasses()}
              value={state.hero.note}
              onChange={(event) =>
                updateState((next) => {
                  next.hero.note = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <Field label="Ruta o URL de imagen">
            <input
              className={textInputClasses()}
              value={state.hero.imageSrc}
              onChange={(event) =>
                updateState((next) => {
                  next.hero.imageSrc = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <Field label="Texto alternativo">
            <input
              className={textInputClasses()}
              value={state.hero.imageAlt}
              onChange={(event) =>
                updateState((next) => {
                  next.hero.imageAlt = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-800">Imagen principal</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Puedes pegar una ruta local accesible por el navegador o cargar una imagen temporal desde tu PC.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                className="text-sm text-slate-600 file:mr-4 file:rounded-xl file:border file:border-slate-300 file:bg-white file:px-3 file:py-2 file:font-medium file:text-slate-800"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
              />
              <button
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                type="button"
                onClick={() =>
                  updateState((next) => {
                    next.hero.imageSrc = defaultState.hero.imageSrc;
                    return next;
                  })
                }
              >
                Restaurar imagen
              </button>
            </div>
          </div>
        </>
      );
    }

    if (selectedEditor === "menu") {
      return (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Etiqueta superior">
              <input
                className={textInputClasses()}
                value={state.menu.kicker}
                onChange={(event) =>
                  updateState((next) => {
                    next.menu.kicker = event.target.value;
                    return next;
                  })
                }
              />
            </Field>

            <Field label="Titulo del menu">
              <input
                className={textInputClasses()}
                value={state.menu.title}
                onChange={(event) =>
                  updateState((next) => {
                    next.menu.title = event.target.value;
                    return next;
                  })
                }
              />
            </Field>
          </div>

          <Field label="Subtitulo del bloque">
            <textarea
              className={`${textInputClasses()} min-h-24`}
              value={state.menu.subtitle}
              onChange={(event) =>
                updateState((next) => {
                  next.menu.subtitle = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Etiqueta del banner inferior">
              <input
                className={textInputClasses()}
                value={state.menu.bannerLabel}
                onChange={(event) =>
                  updateState((next) => {
                    next.menu.bannerLabel = event.target.value;
                    return next;
                  })
                }
              />
            </Field>

            <Field label="Texto destacado del banner">
              <input
                className={textInputClasses()}
                value={state.menu.bannerHighlight}
                onChange={(event) =>
                  updateState((next) => {
                    next.menu.bannerHighlight = event.target.value;
                    return next;
                  })
                }
              />
            </Field>
          </div>

          <Field label="Texto del banner" hint="Usa {highlight} para insertar el texto destacado">
            <textarea
              className={`${textInputClasses()} min-h-24`}
              value={state.menu.bannerText}
              onChange={(event) =>
                updateState((next) => {
                  next.menu.bannerText = event.target.value;
                  return next;
                })
              }
            />
          </Field>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-800">Productos del menu</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Mantiene la edicion del menu dentro del panel lateral, sin empujar el formulario al final de la pagina.
              </p>
            </div>
            <button
              className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
              type="button"
              onClick={() =>
                updateState((next) => {
                  next.menu.items.push(createEmptyMenuItem());
                  return next;
                })
              }
            >
              Agregar producto
            </button>
          </div>

          <div className="grid gap-4">
            {state.menu.items.map((item, index) => (
              <article key={`${item.title}-${index}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Producto {index + 1}</p>
                    <p className="text-xs text-slate-500">Visible dentro de la escena de menu.</p>
                  </div>
                  <button
                    className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-rose-700 transition hover:bg-rose-50"
                    type="button"
                    onClick={() =>
                      updateState((next) => {
                        next.menu.items.splice(index, 1);
                        return next;
                      })
                    }
                  >
                    Eliminar
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Etiqueta">
                    <input className={textInputClasses()} value={item.tag} onChange={(event) => updateMenuItem(index, "tag", event.target.value)} />
                  </Field>

                  <Field label="Titulo">
                    <input className={textInputClasses()} value={item.title} onChange={(event) => updateMenuItem(index, "title", event.target.value)} />
                  </Field>
                </div>

                <Field className="mt-4" label="Descripcion">
                  <textarea
                    className={`${textInputClasses()} min-h-24`}
                    value={item.description}
                    onChange={(event) => updateMenuItem(index, "description", event.target.value)}
                  />
                </Field>

                <Field className="mt-4" label="Precio">
                  <input className={textInputClasses()} value={item.price} onChange={(event) => updateMenuItem(index, "price", event.target.value)} />
                </Field>
              </article>
            ))}
          </div>
        </>
      );
    }

    return (
      <>
        <Field label="Etiqueta superior">
          <input
            className={textInputClasses()}
            value={state.video.kicker}
            onChange={(event) =>
              updateState((next) => {
                next.video.kicker = event.target.value;
                return next;
              })
            }
          />
        </Field>

        <Field label="Titulo del video">
          <input
            className={textInputClasses()}
            value={state.video.title}
            onChange={(event) =>
              updateState((next) => {
                next.video.title = event.target.value;
                return next;
              })
            }
          />
        </Field>

        <Field label="Descripcion de apoyo">
          <textarea
            className={`${textInputClasses()} min-h-28`}
            value={state.video.description}
            onChange={(event) =>
              updateState((next) => {
                next.video.description = event.target.value;
                return next;
              })
            }
          />
        </Field>

        <Field label="Ruta o URL del video">
          <input
            className={textInputClasses()}
            value={state.video.src}
            onChange={(event) =>
              updateState((next) => {
                next.video.src = event.target.value;
                return next;
              })
            }
          />
        </Field>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-medium text-amber-900">Recomendacion para Smart TV</p>
          <p className="mt-1 text-sm leading-6 text-amber-800">
            Usa MP4 H.264, archivo liviano y video sin depender de audio. Algunos navegadores de TV son estrictos con el autoplay.
          </p>
        </div>
      </>
    );
  }

  if (isPlayerMode) {
    return <PlayerView state={state} isPlayerMode syncWithClock liveStartAt={state.meta?.liveUpdatedAt || 0} />;
  }

  return (
    <>
      <div className="app-shell min-h-screen bg-slate-100 font-['Inter'] text-sm tracking-tight text-slate-900">
        <aside className="app-sidebar fixed left-0 top-0 z-40 flex h-screen w-72 flex-col border-r border-slate-200 bg-white px-5 py-6">
          <div className="px-3 pb-6">
            <h1 className="text-xl font-semibold tracking-tight text-slate-950">Signage CMS</h1>
            <p className="mt-1 text-sm text-slate-500">Panel de administracion local</p>
          </div>

          <nav className="grid gap-2">
            <NavItem icon="dashboard" label="Resumen" />
            <NavItem icon="media_output" label="Contenido" active />
            <NavItem icon="tv" label="Reproductores" />
            <NavItem icon="location_on" label="Ubicaciones" />
          </nav>

          <div className="app-card mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-900">Estado de guardado</p>
            <div className="mt-3 flex items-center gap-2">
              <StatusBadge tone={saveTone}>{saveStatus}</StatusBadge>
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Los cambios se guardan automaticamente en esta PC y luego se sincronizan con el servidor local.
            </p>
          </div>

          <div className="mt-auto border-t border-slate-200 pt-5">
            <button className="app-theme-toggle flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-slate-600 transition hover:bg-slate-100 hover:text-slate-950" type="button">
              <MaterialIcon>settings</MaterialIcon>
              <span className="font-medium">Ajustes</span>
            </button>

            <button
              className="app-theme-toggle mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
              type="button"
              onClick={() => setTheme((currentTheme) => (currentTheme === "dark" ? "light" : "dark"))}
            >
              <MaterialIcon>{theme === "dark" ? "light_mode" : "dark_mode"}</MaterialIcon>
              <span className="font-medium">{theme === "dark" ? "Tema claro" : "Tema oscuro"}</span>
            </button>

            <div className="mt-4 flex items-center gap-3 px-3 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700">
                MN
              </div>
              <div className="overflow-hidden">
                <p className="truncate text-sm font-semibold text-slate-900">Martin Nauca</p>
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">Administrador</p>
              </div>
            </div>
          </div>
        </aside>

        <header className="app-header sticky top-0 z-30 ml-72 border-b border-slate-200 bg-white/95 px-8 py-4 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative w-full max-w-xl">
              <MaterialIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</MaterialIcon>
              <input
                className="app-input w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-4 focus:ring-slate-200"
                placeholder="Buscar medios por nombre o tipo"
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                type="button"
                onClick={() => window.open(playerUrl, "_blank", "noopener")}
              >
                Abrir player
              </button>
              <button
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500"
                type="button"
                onClick={() => void publishLive()}
              >
                <MaterialIcon className="text-base">live_tv</MaterialIcon>
                Live
              </button>
            </div>
          </div>
        </header>

        <main className="ml-72 p-8">
          <div className="mx-auto flex max-w-[1400px] flex-col gap-6">
            <section className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Gestion de contenido</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Contenido del player</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                  Gestiona una playlist simple de imagenes y videos sin mezclar escenas que no estas usando.
                </p>
              </div>
              <StatusBadge tone={saveTone}>{saveStatus}</StatusBadge>
            </section>

            <div className="grid gap-4 lg:grid-cols-3">
              <StatsCard label="Medios" value={mediaItems.length} supporting="Imagenes y videos en la playlist activa." />
              <StatsCard label="En reproduccion" value={activeMediaItems} supporting="Elementos visibles dentro del player actual." />
              <StatsCard label="Rotacion" value={`${state.settings.rotationSeconds}s`} supporting="Tiempo por medio antes del cambio." />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_380px]">
              <div className="grid gap-6">
                <SectionCard
                  eyebrow="Previsualizacion"
                  title="Player en vivo"
                  description={previewMode === "live" ? "Espejo del contenido publicado en la TV." : "Explora el borrador antes de mandarlo a live."}
                  actions={
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                          previewMode === "live"
                            ? "bg-slate-950 text-white"
                            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                        type="button"
                        onClick={() => setPreviewMode("live")}
                      >
                        Vista en vivo
                      </button>
                      <button
                        className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                          previewMode === "explore"
                            ? "bg-slate-950 text-white"
                            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                        type="button"
                        onClick={() => setPreviewMode("explore")}
                      >
                        Explorar medios
                      </button>
                    </div>
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">URL del player</p>
                      <p className="mt-1 break-all text-sm leading-6 text-slate-700">{playerUrl}</p>
                    </div>
                    <button
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      type="button"
                      onClick={() => window.open(playerUrl, "_blank", "noopener")}
                    >
                      Abrir player
                    </button>
                  </div>

                  <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-4">
                    <PlayerView
                      state={previewState}
                      autoRotate={previewMode === "live"}
                      sceneIndex={previewMode === "explore" ? previewSceneIndex : null}
                      onSceneChange={previewMode === "live" ? setLivePreviewSceneIndex : setPreviewSceneIndex}
                      syncWithClock={previewMode === "live"}
                      liveStartAt={previewState.meta?.liveUpdatedAt || 0}
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {previewMediaItems.length > 0 ? (
                      previewMediaItems.map((item, index) => (
                        <button
                          key={item.id}
                          className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                            index === (previewMode === "live" ? livePreviewSceneIndex : previewSceneIndex)
                              ? "border-slate-950 bg-slate-950 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                          type="button"
                          onClick={() => {
                            if (previewMode === "explore") {
                              setPreviewSceneIndex(index);
                            }
                          }}
                        >
                          {item.name}
                        </button>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-500">
                        Agrega una imagen o video para ver la previsualizacion.
                      </div>
                    )}
                  </div>
                </SectionCard>
              </div>

              <div className="grid gap-6">
                <SectionCard
                  eyebrow="Playlist"
                  title="Medios cargados"
                  description="Este es tu borrador. Lo que edites aqui no sale a la TV hasta pulsar Live."
                  actions={
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                        type="button"
                        onClick={() => imageUploadInputRef.current?.click()}
                      >
                        <MaterialIcon className="text-base">image</MaterialIcon>
                        Subir imagen
                      </button>
                      <button
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                        type="button"
                        onClick={() => videoUploadInputRef.current?.click()}
                      >
                        <MaterialIcon className="text-base">smart_display</MaterialIcon>
                        Subir video
                      </button>
                    </div>
                  }
                >
                  <input ref={imageUploadInputRef} className="hidden" type="file" accept="image/*" onChange={handlePlaylistUpload} />
                  <input ref={videoUploadInputRef} className="hidden" type="file" accept="video/*" onChange={handlePlaylistUpload} />

                  {filteredMediaItems.length > 0 ? (
                    <div className="grid gap-3">
                      {filteredMediaItems.map((item, index) => {
                        const actualIndex = mediaItems.findIndex((mediaItem) => mediaItem.id === item.id);

                        return (
                        <MediaLibraryItem
                          key={item.id}
                          item={item}
                          index={index}
                          active={actualIndex === previewSceneIndex}
                          onPreview={() => setPreviewSceneIndex(actualIndex)}
                          onRemove={() => removeMediaItem(item.id)}
                        />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
                      <p className="text-base font-medium text-slate-900">No hay medios para mostrar</p>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        Sube una imagen o un video y apareceran aqui de inmediato.
                      </p>
                    </div>
                  )}
                </SectionCard>

                <SectionCard eyebrow="Ajustes" title="Reproduccion" description="Configuracion del borrador que publicaras a live.">
                  <Field label="Segundos por medio" hint="Minimo 5, maximo 60">
                    <input
                      className={textInputClasses()}
                      type="number"
                      min="5"
                      max="60"
                      value={state.settings.rotationSeconds}
                      onChange={(event) =>
                        updateState((next) => {
                          next.settings.rotationSeconds = sanitizeRotationSeconds(event.target.value);
                          return next;
                        })
                      }
                    />
                  </Field>

                  <ToggleField
                    label="Activar playlist"
                    description="Muestra la secuencia de imagenes y videos cargados en la TV."
                    checked={state.settings.showGallery}
                    onChange={() => toggleScene("gallery")}
                  />
                </SectionCard>
              </div>
            </div>
          </div>
        </main>
      </div>

      {isCreationModalOpen ? (
        <CreationModal onClose={() => setIsCreationModalOpen(false)} onPick={handleCreationChoice} />
      ) : null}

      {isEditorOpen ? (
        <Drawer
          title={
            selectedEditor === "hero"
              ? "Portada principal"
              : selectedEditor === "menu"
                ? "Menu principal"
                : "Video promocional"
          }
          description="Los cambios se guardan automaticamente y se reflejan en la vista previa del player."
          onClose={() => setIsEditorOpen(false)}
        >
          {renderEditorContent()}
        </Drawer>
      ) : null}
    </>
  );
}
