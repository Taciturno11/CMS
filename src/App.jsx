import { useCallback, useEffect, useMemo, useState } from "react";
import MiniObsOutput from "./components/MiniObsOutput";
import ObsView from "./components/ObsView";
import PlayerView from "./components/PlayerView";
import useMediaLibrary from "./hooks/useMediaLibrary";
import useServerSync from "./hooks/useServerSync";
import { uploadMediaFile } from "./lib/configApi";
import {
  cloneState,
  defaultState,
  mergeState,
  normalizeMediaItems,
  sanitizeRotationSeconds,
  STORAGE_KEY,
} from "./lib/defaultState";

const THEME_STORAGE_KEY = "digital-signage-theme";

function getCurrentMode() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  return mode === "player" || mode === "obs" || mode === "mini-output" ? mode : "panel";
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
            className="app-button-secondary rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            type="button"
            onClick={onPreview}
          >
            Ver
          </button>
          <button
            className="app-button-danger rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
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
            className="app-button-secondary rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            type="button"
            onClick={onToggle}
          >
            {scene.enabled ? "Pausar" : "Activar"}
          </button>
          <button
            className="app-button-primary rounded-lg bg-slate-950 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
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
            className="app-button-secondary rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            type="button"
            onClick={onToggle}
          >
            {scene.enabled ? "Desactivar" : "Activar"}
          </button>
          <button
            className="app-button-primary rounded-xl bg-slate-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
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
      <aside className="app-card panel-scrollbar flex h-full w-full max-w-[480px] flex-col overflow-y-auto rounded-[28px] border border-slate-200 bg-white shadow-2xl">
        <header className="app-card sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Editor</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{title}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
            </div>
            <button
              className="app-icon-button flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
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
      <div className="app-card w-full max-w-3xl rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Nuevo contenido</p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Elige que deseas crear o editar</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Este MVP trabaja con tres bloques principales. Selecciona una accion clara para evitar saltos innecesarios en la interfaz.
            </p>
          </div>
          <button
            className="app-icon-button flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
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
              className="app-option-card rounded-2xl border border-slate-200 bg-slate-50 p-5 text-left transition hover:border-slate-300 hover:bg-white hover:shadow-sm"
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
  const currentMode = getCurrentMode();
  const isPlayerMode = currentMode === "player";
  const isObsMode = currentMode === "obs";
  const isMiniOutputMode = currentMode === "mini-output";
  const [state, setState] = useState(loadInitialState);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEditor, setSelectedEditor] = useState("hero");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isCreationModalOpen, setIsCreationModalOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) || "light";
    } catch {
      return "light";
    }
  });

  // ── Server sync hook ──
  const { liveState, saveStatus, saveTone, publishLive } = useServerSync({ isPlayerMode, state, setState });

  // ── Update helper ──
  const updateState = useCallback((producer) => {
    setState((currentState) => producer(cloneState(currentState)));
  }, []);

  // ── Media library hook ──
  const {
    mediaItems,
    liveMediaItems,
    previewSceneIndex,
    setPreviewSceneIndex,
    livePreviewSceneIndex,
    setLivePreviewSceneIndex,
    previewMode,
    setPreviewMode,
    previewState,
    previewMediaItems,
    handlePlaylistUpload,
    removeMediaItem,
    isUploading,
    imageUploadInputRef,
    videoUploadInputRef,
  } = useMediaLibrary({ state, liveState, updateState });

  const playerUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", "player");
    return url.toString();
  }, []);

  const obsUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", "obs");
    return url.toString();
  }, []);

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
  }, [mediaItems.length, setPreviewSceneIndex]);

  useEffect(() => {
    if (liveMediaItems.length === 0) {
      setLivePreviewSceneIndex(0);
      return;
    }

    setLivePreviewSceneIndex((currentIndex) => Math.min(currentIndex, liveMediaItems.length - 1));
  }, [liveMediaItems.length, setLivePreviewSceneIndex]);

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

  function updateMenuItem(index, field, value) {
    updateState((nextState) => {
      nextState.menu.items[index][field] = value;
      return nextState;
    });
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const result = await uploadMediaFile(file);
    if (result) {
      updateState((nextState) => {
        nextState.hero.imageSrc = result.url;
        return nextState;
      });
    }
    event.target.value = "";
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
        duration: `${mediaItems.length} medios`,
        summary: "Rotacion simple de imagenes a pantalla completa.",
        meta: mediaItems.map((item) => item.name).join(", ") || "Sin medios",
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

          <div className="app-surface rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-800">Imagen principal</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Puedes pegar una ruta local accesible por el navegador o cargar una imagen temporal desde tu PC.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                className="app-file-input text-sm text-slate-600 file:mr-4 file:rounded-xl file:border file:border-slate-300 file:bg-white file:px-3 file:py-2 file:font-medium file:text-slate-800"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
              />
              <button
                className="app-button-secondary rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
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

          <div className="app-surface flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-800">Productos del menu</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Mantiene la edicion del menu dentro del panel lateral, sin empujar el formulario al final de la pagina.
              </p>
            </div>
            <button
              className="app-button-primary rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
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
              <article key={`${item.title}-${index}`} className="app-surface rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Producto {index + 1}</p>
                    <p className="text-xs text-slate-500">Visible dentro de la escena de menu.</p>
                  </div>
                  <button
                    className="app-button-danger rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-rose-700 transition hover:bg-rose-50"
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

  if (isObsMode) {
    return <ObsView />;
  }

  if (isMiniOutputMode) {
    return <MiniObsOutput />;
  }

  return (
    <>
      <div className="app-shell min-h-screen bg-[#f7f7f5] font-['Inter'] text-sm text-[#18181b]">
        <header className="border-b border-[#deded8] bg-[#f7f7f5]/95 px-4 py-4 backdrop-blur md:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Signage CMS</h1>
              <p className="mt-1 text-xs text-[#71717a]">Panel local MVP</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={saveTone}>{saveStatus}</StatusBadge>
              <button
                className="inline-flex items-center gap-2 rounded-md border border-[#d4d4d0] bg-white px-3 py-2 text-sm font-medium text-[#3f3f46] transition hover:border-[#a1a1aa]"
                type="button"
                onClick={() => window.open(playerUrl, "_blank", "noopener")}
              >
                <MaterialIcon className="text-base">open_in_new</MaterialIcon>
                Player
              </button>
              <button
                className="inline-flex items-center gap-2 rounded-md border border-[#d4d4d0] bg-white px-3 py-2 text-sm font-medium text-[#3f3f46] transition hover:border-[#a1a1aa]"
                type="button"
                onClick={() => window.open(obsUrl, "_blank", "noopener")}
              >
                <MaterialIcon className="text-base">monitoring</MaterialIcon>
                Mini OBS
              </button>
              <button
                className="inline-flex items-center gap-2 rounded-md bg-[#18181b] px-3 py-2 text-sm font-medium text-white transition hover:bg-black"
                type="button"
                onClick={() => void publishLive()}
              >
                <MaterialIcon className="text-base">live_tv</MaterialIcon>
                Publicar
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 md:px-8 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-md border border-[#d4d4d0] bg-white p-1">
                <button
                  className={`rounded px-3 py-1.5 text-sm font-medium transition ${
                    previewMode === "live" ? "bg-[#18181b] text-white" : "text-[#52525b] hover:text-[#18181b]"
                  }`}
                  type="button"
                  onClick={() => setPreviewMode("live")}
                >
                  Live
                </button>
                <button
                  className={`rounded px-3 py-1.5 text-sm font-medium transition ${
                    previewMode === "explore" ? "bg-[#18181b] text-white" : "text-[#52525b] hover:text-[#18181b]"
                  }`}
                  type="button"
                  onClick={() => setPreviewMode("explore")}
                >
                  Borrador
                </button>
              </div>

              <p className="text-xs text-[#71717a]">
                {activeMediaItems} medios activos / {activeScenes} escenas activas
              </p>
            </div>

            <div className="overflow-hidden rounded-lg border border-[#d4d4d0] bg-black">
              <PlayerView
                state={previewState}
                autoRotate={previewMode === "live"}
                sceneIndex={previewMode === "explore" ? previewSceneIndex : null}
                onSceneChange={previewMode === "live" ? setLivePreviewSceneIndex : setPreviewSceneIndex}
                syncWithClock={previewMode === "live"}
                liveStartAt={previewState.meta?.liveUpdatedAt || 0}
              />
            </div>

            {previewMediaItems.length > 0 ? (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {previewMediaItems.map((item, index) => (
                  <button
                    key={item.id}
                    className={`shrink-0 rounded-md border px-3 py-2 text-left text-xs transition ${
                      index === (previewMode === "live" ? livePreviewSceneIndex : previewSceneIndex)
                        ? "border-[#18181b] bg-[#18181b] text-white"
                        : "border-[#d4d4d0] bg-white text-[#52525b] hover:border-[#a1a1aa]"
                    }`}
                    type="button"
                    onClick={() => {
                      if (previewMode === "explore") {
                        setPreviewSceneIndex(index);
                      }
                    }}
                  >
                    <span className="block max-w-40 truncate font-medium">{item.name}</span>
                    <span className="mt-1 block uppercase tracking-wide opacity-70">{item.type}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <aside className="grid content-start gap-5">
            <section className="rounded-lg border border-[#d4d4d0] bg-white p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="font-semibold">Medios</h2>
                <span className="text-xs text-[#71717a]">{mediaItems.length}</span>
              </div>

              <div className="mb-3 flex gap-2">
                <button
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-[#d4d4d0] bg-white px-3 py-2 text-sm font-medium text-[#3f3f46] transition hover:border-[#a1a1aa]"
                  type="button"
                  onClick={() => imageUploadInputRef.current?.click()}
                  disabled={isUploading}
                >
                  <MaterialIcon className="text-base">image</MaterialIcon>
                  Imagen
                </button>
                <button
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-[#18181b] bg-[#18181b] px-3 py-2 text-sm font-medium text-white transition hover:bg-black"
                  type="button"
                  onClick={() => videoUploadInputRef.current?.click()}
                  disabled={isUploading}
                >
                  <MaterialIcon className="text-base">movie</MaterialIcon>
                  Video
                </button>
              </div>

              <input ref={imageUploadInputRef} className="hidden" type="file" accept="image/*" onChange={handlePlaylistUpload} />
              <input ref={videoUploadInputRef} className="hidden" type="file" accept="video/*" onChange={handlePlaylistUpload} />

              <div className="relative mb-3">
                <MaterialIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a1a1aa]">search</MaterialIcon>
                <input
                  className="w-full rounded-md border border-[#d4d4d0] bg-[#fbfbfa] py-2 pl-10 pr-3 text-sm outline-none transition placeholder:text-[#a1a1aa] focus:border-[#18181b]"
                  placeholder="Buscar"
                  type="text"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>

              <div className="grid max-h-[360px] gap-2 overflow-y-auto pr-1">
                {filteredMediaItems.length > 0 ? (
                  filteredMediaItems.map((item, index) => {
                    const actualIndex = mediaItems.findIndex((mediaItem) => mediaItem.id === item.id);
                    const isActive = actualIndex === previewSceneIndex;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-md border p-3 ${isActive ? "border-[#18181b]" : "border-[#e4e4e0]"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            className="min-w-0 text-left"
                            type="button"
                            onClick={() => {
                              setPreviewMode("explore");
                              setPreviewSceneIndex(actualIndex);
                            }}
                          >
                            <span className="block truncate text-sm font-medium">{item.name}</span>
                            <span className="mt-1 block text-xs uppercase tracking-wide text-[#71717a]">
                              {item.type === "video" ? "Video" : "Imagen"} {index + 1}
                            </span>
                          </button>
                          <button
                            className="rounded border border-[#ef4444]/30 px-2 py-1 text-xs font-medium text-[#b91c1c] transition hover:bg-[#fef2f2]"
                            type="button"
                            onClick={() => removeMediaItem(item.id)}
                          >
                            Quitar
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-md border border-dashed border-[#d4d4d0] px-4 py-8 text-center text-sm text-[#71717a]">
                    Sin medios
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-lg border border-[#d4d4d0] bg-white p-4">
              <h2 className="mb-4 font-semibold">Reproduccion</h2>
              <div className="grid gap-4">
                <Field label="Segundos por medio" hint="5 a 60">
                  <input
                    className="w-full rounded-md border border-[#d4d4d0] bg-[#fbfbfa] px-3 py-2 text-sm outline-none transition focus:border-[#18181b]"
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

                <label className="flex items-center justify-between gap-4 rounded-md border border-[#e4e4e0] px-3 py-2">
                  <span className="text-sm font-medium">Playlist</span>
                  <input
                    className="h-4 w-4 accent-[#18181b]"
                    type="checkbox"
                    checked={state.settings.showGallery}
                    onChange={() => toggleScene("gallery")}
                  />
                </label>
              </div>
            </section>

            <section className="rounded-lg border border-[#d4d4d0] bg-white p-4">
              <h2 className="mb-4 font-semibold">Escenas opcionales</h2>
              <div className="grid gap-2">
                {scenes.filter((scene) => scene.editorKey !== "gallery").map((scene) => (
                  <div key={scene.editorKey} className="flex items-center justify-between gap-3 rounded-md border border-[#e4e4e0] p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{scene.name}</p>
                      <p className="text-xs text-[#71717a]">{scene.type}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        className={`rounded px-2 py-1 text-xs font-medium ${
                          scene.enabled ? "bg-[#18181b] text-white" : "border border-[#d4d4d0] text-[#52525b]"
                        }`}
                        type="button"
                        onClick={() => toggleScene(scene.editorKey)}
                      >
                        {scene.enabled ? "Activa" : "Pausada"}
                      </button>
                      <button
                        className="rounded border border-[#d4d4d0] px-2 py-1 text-xs font-medium text-[#52525b] transition hover:border-[#a1a1aa]"
                        type="button"
                        onClick={() => openEditor(scene.editorKey)}
                      >
                        Editar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </main>
      </div>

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
