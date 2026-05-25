export const STORAGE_KEY = "digital-signage-panel-state-v4";
export const DEFAULT_ROTATION_SECONDS = 5;
export const DEFAULT_GALLERY_IMAGES = ["/assets/prueba1.png", "/assets/prueba2.png"];
export const DEFAULT_MEDIA_ITEMS = [
  {
    id: "media-1",
    type: "image",
    src: "/assets/prueba1.png",
    name: "prueba1.png",
  },
  {
    id: "media-2",
    type: "image",
    src: "/assets/prueba2.png",
    name: "prueba2.png",
  },
];
export const DEFAULT_PLAYER_IMAGE = DEFAULT_GALLERY_IMAGES[0];
export const DEFAULT_VIDEO_SRC = "/assets/media/promo-loop.mp4";
export const PLAYER_POLL_INTERVAL_MS = 5000;

export const defaultState = {
  meta: {
    liveUpdatedAt: 0,
  },
  brand: {
    eyebrow: "Panel local signage",
    title: "Sabor Local",
  },
  settings: {
    rotationSeconds: DEFAULT_ROTATION_SECONDS,
    showHero: false,
    showMenu: false,
    showVideo: false,
    showGallery: true,
    mediaItems: DEFAULT_MEDIA_ITEMS,
  },
  hero: {
    kicker: "Promocion destacada",
    title: "Combo Burger Night",
    subtitle:
      "Hamburguesa premium, papas crocantes y bebida helada. Ideal para validar una experiencia signage clara y legible en TV.",
    offerBadge: "Hoy",
    price: "S/ 24.90",
    note: "Disponible de 6:00 PM a 10:00 PM",
    imageSrc: DEFAULT_PLAYER_IMAGE,
    imageAlt: "Imagen promocional principal del negocio",
  },
  menu: {
    kicker: "Menu rapido",
    title: "Favoritos del turno",
    subtitle: "Bloque pensado para lectura a distancia con cambios simples desde el panel.",
    items: [
      {
        tag: "Combo estrella",
        title: "Smash Burger + Papas",
        description: "Pan brioche, doble carne, cheddar, pepinillos y salsa de la casa.",
        price: "S/ 19.90",
      },
      {
        tag: "Nuevo",
        title: "Wrap Crispy Chicken",
        description: "Pollo crocante, mix fresco, queso crema y aliño suave de ajo tostado.",
        price: "S/ 17.50",
      },
      {
        tag: "Bebida",
        title: "Limonada Frozen",
        description: "Preparada al momento. Ideal para promociones de temporada.",
        price: "S/ 7.90",
      },
    ],
    bannerLabel: "Sugerencia comercial",
    bannerText: "Agrega postre por {highlight} y mejora el ticket promedio.",
    bannerHighlight: "S/ 5.00",
  },
  video: {
    kicker: "Escena multimedia",
    title: "Video promocional opcional",
    description:
      "Si colocas un archivo local MP4 o una ruta accesible desde la red, esta escena lo reproduce en bucle con audio silenciado.",
    src: DEFAULT_VIDEO_SRC,
  },
};

export function cloneState(value) {
  return JSON.parse(JSON.stringify(value));
}

function buildMediaName(src, fallbackName = "") {
  if (fallbackName) {
    return fallbackName;
  }

  if (typeof src !== "string" || src.length === 0) {
    return "medio";
  }

  const normalizedSrc = src.split("?")[0];
  const segments = normalizedSrc.split("/");
  return segments[segments.length - 1] || "medio";
}

export function normalizeMediaItems(mediaItems, { fallbackToDefaults = true } = {}) {
  if (!Array.isArray(mediaItems)) {
    return fallbackToDefaults ? cloneState(DEFAULT_MEDIA_ITEMS) : [];
  }

  const normalizedItems = mediaItems
    .map((item, index) => {
      if (typeof item === "string") {
        return {
          id: `media-${index + 1}`,
          type: "image",
          src: item,
          name: buildMediaName(item),
        };
      }

      if (!item || typeof item !== "object" || typeof item.src !== "string" || item.src.length === 0) {
        return null;
      }

      const type = item.type === "video" ? "video" : "image";

      return {
        id: item.id || `media-${index + 1}`,
        type,
        src: item.src,
        name: buildMediaName(item.src, item.name),
      };
    })
    .filter(Boolean);

  if (normalizedItems.length > 0) {
    return normalizedItems;
  }

  return fallbackToDefaults ? cloneState(DEFAULT_MEDIA_ITEMS) : [];
}

export function sanitizeRotationSeconds(value) {
  const numericValue = Number(value);
  if (Number.isNaN(numericValue)) {
    return DEFAULT_ROTATION_SECONDS;
  }

  return Math.min(60, Math.max(5, Math.round(numericValue)));
}

/**
 * Derives the galleryImages array from mediaItems.
 * This is computed, not stored — avoids the old duplication problem.
 */
export function deriveGalleryImages(mediaItems) {
  return normalizeMediaItems(mediaItems, { fallbackToDefaults: false })
    .filter((item) => item.type === "image")
    .map((item) => item.src);
}

export function mergeState(partialState) {
  const nextState = cloneState(defaultState);
  const incomingMediaItems = Array.isArray(partialState?.settings?.mediaItems)
    ? normalizeMediaItems(partialState.settings.mediaItems)
    : cloneState(nextState.settings.mediaItems);

  nextState.meta = { ...nextState.meta, ...(partialState?.meta || {}) };
  nextState.brand = { ...nextState.brand, ...(partialState?.brand || {}) };
  nextState.settings = {
    ...nextState.settings,
    ...(partialState?.settings || {}),
    mediaItems: incomingMediaItems,
  };
  nextState.hero = { ...nextState.hero, ...(partialState?.hero || {}) };
  nextState.menu = { ...nextState.menu, ...(partialState?.menu || {}) };
  nextState.video = { ...nextState.video, ...(partialState?.video || {}) };

  if (Array.isArray(partialState?.menu?.items) && partialState.menu.items.length > 0) {
    nextState.menu.items = partialState.menu.items.map((item) => ({
      tag: item.tag || "",
      title: item.title || "",
      description: item.description || "",
      price: item.price || "",
    }));
  }

  nextState.settings.rotationSeconds = sanitizeRotationSeconds(nextState.settings.rotationSeconds);

  // Remove legacy galleryImages from stored state — it's now derived
  delete nextState.settings.galleryImages;

  return nextState;
}
