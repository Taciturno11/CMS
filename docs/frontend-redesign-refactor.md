# Frontend Redesign and TypeScript Refactor

## Objetivo

Reconstruir la interfaz del CMS con una base minimalista, clara y escalable, sin pantallas o acciones falsas. El producto debe mostrar solo capacidades existentes:

- gestionar medios simples
- previsualizar player
- publicar live
- abrir player
- abrir Mini OBS
- configurar reproduccion basica
- operar Mini OBS con fuentes, overlay y link publico

## Principios de UX

- Sin sidebar hasta que existan modulos reales.
- Sin usuario, ubicaciones o reproductores ficticios.
- Acciones primarias visibles y pocas.
- Preview primero: el usuario debe ver que se va a transmitir.
- Controles cerca del contexto que modifican.
- Estados claros: borrador, live, fuente activa, transmision activa.
- Layout denso pero limpio, pensado como herramienta operativa, no landing page.

## Layout propuesto

### CMS Panel

Estructura:

```text
Header compacto
  - Nombre producto
  - Estado sincronizacion
  - Abrir Player
  - Abrir Mini OBS
  - Publicar

Main
  - Columna principal: preview del player + links/salida
  - Columna derecha: medios, reproduccion, escenas opcionales
```

### Mini OBS

Estructura:

```text
Toolbar
  - Capturar pantalla
  - Solo imagen
  - Video loop
  - Retransmitir
  - Quitar fuente
  - Audio local
  - Preview local

Preview
  - Canvas 16:9
  - Edicion directa de overlay
  - Links local/publico debajo

Panel lateral
  - Estado
  - Overlay
  - Archivados, futuro
```

## Refactor TypeScript

### Meta

Migrar `src/` a TypeScript sin reescribir backend todavia. `server.js` puede seguir en JavaScript hasta que estabilicemos el modelo de datos.

### Fases

1. Agregar TypeScript base.
2. Convertir `src/lib` a `.ts`.
3. Convertir hooks a `.ts`.
4. Convertir componentes a `.tsx`.
5. Extraer componentes de `App.tsx`.
6. Tipar estado del signage y media.
7. Tipar eventos Mini OBS gradualmente.

## Tipos centrales

```ts
type MediaType = "image" | "video";

type MediaItem = {
  id: string;
  type: MediaType;
  src: string;
  name: string;
};

type SignageState = {
  meta: { liveUpdatedAt: number };
  brand: { eyebrow: string; title: string };
  settings: {
    rotationSeconds: number;
    showHero: boolean;
    showMenu: boolean;
    showVideo: boolean;
    showGallery: boolean;
    mediaItems: MediaItem[];
  };
  hero: Record<string, string>;
  menu: {
    kicker: string;
    title: string;
    subtitle: string;
    items: MenuItem[];
    bannerLabel: string;
    bannerText: string;
    bannerHighlight: string;
  };
  video: {
    kicker: string;
    title: string;
    description: string;
    src: string;
  };
};
```

## Reglas de implementacion

- Cambios pequeños y verificables.
- No tocar backend salvo endpoints necesarios.
- `npm run build` debe pasar siempre.
- Mantener compatibilidad con config existente en `runtime_data/signage-config.json`.
- No agregar dependencias UI grandes ahora.
- Evitar componentes decorativos; cada bloque debe servir a operacion real.

## Riesgos

- `App.jsx` es demasiado grande. Migrar directo a TypeScript puede dejar tipos debiles al inicio.
- Mini OBS mezcla UI, WebRTC, canvas y archivos. Conviene extraer hooks despues.
- Archivos cargados como `blob:` no sobreviven refresh. Persistencia real debe pasar por uploads/backend.

## Siguiente paso recomendado

Primero migrar TypeScript base y tipos compartidos. Luego rediseñar `App` en componentes:

- `PanelShell`
- `PreviewPanel`
- `MediaPanel`
- `PlaybackSettings`
- `OptionalScenes`
- `ActionHeader`
