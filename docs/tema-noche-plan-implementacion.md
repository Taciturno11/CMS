# Plan de implementacion: tema noche

## 1. Objetivo

Agregar un modo noche al CMS de Unitek manteniendo la experiencia visual profesional, sin tocar backend, base de datos ni el contrato publico del Device Agent.

El cambio debe aplicarse primero en local y debe cubrir principalmente:

- Layout admin.
- Layout cliente.
- Sidebar.
- Header.
- Cards.
- Formularios.
- Tablas.
- Modales.
- Selects.
- Toasts.
- Dashboard y graficos.
- Modulos principales del CMS.

El toggle de tema debe ubicarse en la parte inferior del sidebar.

## 2. Estado actual detectado

El proyecto ya tiene una base parcial para tema claro/oscuro en `src/index.css`.

Actualmente existen reglas para:

- `body.theme-light`
- `body.theme-dark`
- `.app-shell`
- `.app-sidebar`
- `.app-header`
- `.app-card`
- `.app-stat`
- `.app-nav-item`
- `.app-theme-toggle`
- `.app-status-badge`
- `.app-input`
- `.app-toggle`
- `.app-surface`
- `.app-option-card`
- `.app-preview-surface`
- `.app-icon-button`
- `.app-button-secondary`
- `.app-button-primary`
- `.app-button-danger`
- `.app-button-live`
- `.app-file-input`

Pero el tema oscuro no esta realmente conectado porque todavia no existe:

- `ThemeProvider`.
- Hook de tema.
- Persistencia en `localStorage`.
- Toggle visual en el sidebar.
- Aplicacion controlada de `theme-light` / `theme-dark` en `body`.

En resumen:

```text
CSS base para dark theme: existe parcialmente.
Estado global de tema: no existe.
Toggle en UI: no existe.
Cobertura visual completa: incompleta.
```

## 3. Arquitectura visual actual

Los layouts principales usan una estructura compartida:

```text
App
  -> AdminLayout / ClientLayout
    -> Shell
      -> Sidebar
      -> Header
      -> main content
```

Archivos clave:

| Archivo | Responsabilidad | Impacto tema noche |
|---|---|---|
| `src/App.tsx` | Rutas, auth, layouts | Puede envolver con provider de tema |
| `src/components/layout/Shell.tsx` | Contenedor visual base | Debe responder al tema |
| `src/components/layout/Sidebar.tsx` | Navegacion lateral compartida | Debe incluir toggle abajo |
| `src/components/layout/Header.tsx` | Header superior | Debe adaptar fondo, menu usuario y bordes |
| `src/layouts/admin/AdminLayout.tsx` | Layout admin | Debe heredar tema |
| `src/layouts/client/ClientLayout.tsx` | Layout cliente | Debe heredar tema |
| `src/index.css` | Estilos globales | Debe completar reglas dark |

## 4. Componentes UI que deben adaptarse

Los componentes comunes nacen hoy con clases Tailwind claras, por ejemplo:

- `bg-white`
- `bg-slate-50`
- `text-slate-900`
- `text-slate-500`
- `border-slate-200`
- `border-slate-300`
- `shadow-slate-300/60`

Componentes clave:

| Archivo | Estado actual | Recomendacion |
|---|---|---|
| `src/components/ui/Button.tsx` | Variantes hardcodeadas en claro | Agregar clases semanticas `app-button-*` |
| `src/components/ui/Card.tsx` | `bg-white`, borde claro, sombra clara | Agregar `app-card` |
| `src/components/ui/Input.tsx` | `bg-white`, texto oscuro | Agregar `app-input` |
| `src/components/ui/Select.tsx` | Usa portal a `document.body` | Dar clase propia al menu portal |
| `src/components/ui/Table.tsx` | Tabla clara | Agregar `app-table` o reglas especificas |
| `src/components/ui/Modal.tsx` | Modal claro | Agregar `app-modal` |
| `src/components/ui/Toast.tsx` | Colores por estado | Ajustar para dark sin perder tono success/error |
| `src/components/ui/Pagination.tsx` | Fondo claro | Cubrir con estilos dark |
| `src/components/ui/LoadingScreen.tsx` | Fondo claro fijo | Adaptar a tema |

## 5. Sidebar y toggle de tema

El toggle debe ir al final del sidebar, debajo de la navegacion.

Archivo principal:

```text
src/components/layout/Sidebar.tsx
```

Comportamiento recomendado:

### Sidebar expandido

Mostrar:

```text
[icono luna] Tema noche
```

o si ya esta en dark:

```text
[icono sol] Tema claro
```

### Sidebar colapsado

Mostrar solo icono:

```text
[dark_mode]
```

o:

```text
[light_mode]
```

Debe tener `title` para tooltip nativo:

- `Activar tema noche`
- `Activar tema claro`

Iconos recomendados:

- `dark_mode`
- `light_mode`

Como el sidebar ya usa `MaterialIcon`, conviene mantener ese sistema para no mezclar librerias innecesariamente.

## 6. Manejo de estado de tema

Se recomienda crear una solucion simple y local al frontend.

Archivos posibles:

```text
src/hooks/useTheme.ts
src/context/ThemeContext.tsx
```

O una sola pieza:

```text
src/providers/ThemeProvider.tsx
```

Estado:

```ts
type ThemeMode = "light" | "dark";
```

Persistencia:

```text
localStorage["cms-theme"] = "light" | "dark"
```

Aplicacion visual:

```text
document.body.classList.remove("theme-light", "theme-dark")
document.body.classList.add(`theme-${theme}`)
```

Regla importante:

Si el modo actual de la app es `player`, no debe aplicarse el tema del CMS sobre la vista player.

El proyecto ya tiene:

```text
body.player-mode
```

Por eso el tema noche no debe interferir con el player.

## 7. Paleta recomendada

No conviene usar negro puro en todo. El CMS es operativo, asi que el tema noche debe sentirse sobrio, tecnico y legible.

Paleta recomendada:

| Uso | Color |
|---|---|
| Fondo general | `#020617` |
| Fondo secundario | `#0f172a` |
| Superficie/card | `#111827` o `#172033` |
| Sidebar/header | `rgba(15, 23, 42, 0.94)` |
| Borde suave | `#1e293b` |
| Borde visible | `#334155` |
| Texto principal | `#f8fafc` |
| Texto secundario | `#cbd5e1` |
| Texto auxiliar | `#94a3b8` |
| Texto deshabilitado | `#64748b` |
| Acento principal | azul Unitek / `#2563eb` |
| Success | emerald suave |
| Warning | amber suave |
| Danger | red suave |

## 8. Estrategia tecnica recomendada

### Enfoque correcto

Usar una mezcla controlada de:

1. Estado global de tema.
2. Clase en `body`.
3. Clases semanticas en componentes comunes.
4. Reglas CSS especificas para dark theme.

Esto evita reescribir todo el proyecto pagina por pagina.

### No recomendado

No conviene hacer un reemplazo masivo de todas las clases Tailwind tipo:

```text
bg-white -> dark:bg-slate-900
text-slate-900 -> dark:text-slate-100
```

Motivos:

- El proyecto usa Tailwind v4 por import CSS, no se debe asumir configuracion clasica `darkMode`.
- Hay muchos componentes con combinaciones especificas.
- Se puede romper previews, media, player o vistas tecnicas.
- Seria facil oscurecer zonas que deben mantenerse visualmente independientes, como previews de pantalla o TV live.

## 9. Graficos

Los graficos usan `recharts`.

Archivos detectados:

```text
src/components/admin/AdminDashboardView.tsx
src/pages/client/DashboardPage.tsx
src/components/admin/AdminSectionViews.tsx
```

Hay colores hardcodeados:

```tsx
<CartesianGrid stroke="#e2e8f0" />
<LabelList fill="#334155" />
<Bar fill="#2563eb" />
```

Problema esperado:

En dark mode, la card puede verse bien, pero:

- grilla puede quedar demasiado clara o invasiva;
- labels pueden tener bajo contraste;
- ticks pueden seguir pensados para fondo claro;
- tooltips pueden verse con fondo claro.

Recomendacion:

Crear helper visual para charts:

```ts
const chartTheme = {
  grid: isDark ? "#334155" : "#e2e8f0",
  label: isDark ? "#e2e8f0" : "#334155",
  tick: isDark ? "#94a3b8" : "#64748b",
};
```

O pasar clases/variables CSS si se quiere evitar prop drilling.

## 10. Modulos que requieren mas cuidado

### Dashboard

Debe verse muy bien porque es la primera impresion del CMS.

Riesgos:

- cards de KPI;
- cards de graficos;
- tabla de clientes;
- panel lateral;
- accesos rapidos;
- estados online/offline.

### Agentes

Archivo principal:

```text
src/pages/admin/PlayersPage.tsx
src/features/devices/components/AgentCard.tsx
```

Riesgos:

- cards tienen fondo `#F8F9FA`;
- botones tienen colores personalizados;
- badges por estado;
- hardware reportado;
- acciones success/warning/danger.

Debe mantenerse claro:

- Pendiente.
- Detectando pantallas.
- Listo.
- Online/offline.
- Editar.
- Desvincular.
- Eliminar.

### Gestionar contenido

Archivo:

```text
src/pages/admin/DeviceContentPage.tsx
```

Riesgos:

- pizarra de pantallas;
- inspector;
- galeria multimedia;
- TV live preview;
- overlay;
- contenido visual.

Recomendacion:

El chrome del CMS puede pasar a tema noche, pero los previews de pantalla, video, imagen y TV live no deben recibir filtros globales ni oscurecerse artificialmente.

### Settings / Seguridad

Archivo:

```text
src/components/settings/TwoFactorSettingsPanel.tsx
```

Riesgos:

- formularios OTP;
- estados success/error;
- cards internas;
- inputs sin componente `Input`.

Debe mantenerse muy legible porque contiene acciones sensibles.

### Login

Archivo:

```text
src/pages/LoginPage.tsx
```

El login tiene una identidad visual propia.

Opciones:

1. Mantener login siempre en tema claro por ahora.
2. Hacer login theme-aware en una segunda fase.

Recomendacion MVP:

Primero aplicar tema noche solo al CMS autenticado. Luego evaluar login.

## 11. Portal de Select

`Select.tsx` usa:

```tsx
createPortal(..., document.body)
```

Esto significa que el menu flotante no esta dentro de `.app-shell`.

Para dark mode, el menu debe depender de:

```text
body.theme-dark
```

o recibir una clase semantica:

```text
app-select-menu
```

Recomendacion:

Agregar clases:

- `app-select-trigger`
- `app-select-input`
- `app-select-menu`
- `app-select-option`

Asi el dropdown se adapta aunque este renderizado fuera del layout.

## 12. Modal y overlays

Los modales actuales tienen:

```text
bg-white
border-slate-200
shadow-2xl
```

En dark mode deben verse como superficies elevadas:

```text
background: #0f172a
border: #334155
box-shadow: 0 24px 70px rgba(0,0,0,.55)
```

El backdrop puede mantenerse:

```text
bg-slate-950/35
```

Pero en dark mode podria ser un poco mas fuerte:

```text
bg-black/55
```

## 13. Reglas de no regresion

No tocar:

- Backend.
- `/device/*`.
- Base de datos.
- Auth.
- 2FA.
- SMTP.
- Media API.
- Config API.
- Device Agent contract.
- JSON runtime.

No aplicar filtros globales como:

```css
filter: invert(...)
```

No usar `backdrop-blur` global en el CMS porque puede afectar previews y texto.

No oscurecer imagenes/videos subidos por el usuario.

No cambiar la estructura de rutas.

## 14. Fases recomendadas

### Fase 1: infraestructura de tema

Cambios:

- Crear provider/hook de tema.
- Persistir en localStorage.
- Aplicar `theme-light` / `theme-dark` en body.
- Agregar toggle en Sidebar.
- Asegurar que player no se vea afectado.

Archivos probables:

```text
src/App.tsx
src/components/layout/Sidebar.tsx
src/index.css
src/hooks/useTheme.ts o src/providers/ThemeProvider.tsx
```

Riesgo:

Bajo.

### Fase 2: componentes UI base

Cambios:

- Card.
- Button.
- Input.
- Select.
- Table.
- Modal.
- Pagination.
- LoadingScreen.

Archivos probables:

```text
src/components/ui/*
src/index.css
```

Riesgo:

Medio, porque estos componentes se usan en muchas pantallas.

### Fase 3: dashboard y graficos

Cambios:

- Ajustar ChartCard.
- Ajustar colores de Recharts.
- Ajustar panel lateral.
- Ajustar tablas/resumen.

Archivos probables:

```text
src/components/admin/adminShared.tsx
src/components/admin/AdminDashboardView.tsx
src/components/admin/DashboardSidePanel.tsx
src/pages/client/DashboardPage.tsx
```

Riesgo:

Medio.

### Fase 4: modulos principales

Cambios:

- Agentes.
- Pantallas.
- Contenido.
- Usuarios.
- Clientes.
- Sedes.
- Settings.
- Profile.

Archivos probables:

```text
src/pages/admin/*
src/pages/client/*
src/features/devices/components/*
src/components/settings/*
```

Riesgo:

Medio-alto por cantidad de clases hardcodeadas.

### Fase 5: DeviceContentPage

Cambios:

- Ajustar pizarra sin afectar previews.
- Ajustar inspector.
- Ajustar galeria.
- Ajustar TV live form.
- Mantener imagenes/videos sin filtros.

Archivo principal:

```text
src/pages/admin/DeviceContentPage.tsx
```

Riesgo:

Alto visualmente, bajo funcionalmente si no se toca API.

## 15. Validaciones recomendadas

Despues de implementar:

```bash
npm run typecheck
npm run build:all
```

Validacion visual manual:

- Login normal.
- Admin dashboard.
- Sidebar expandido.
- Sidebar colapsado.
- Toggle de tema.
- Header y menu usuario.
- Clientes.
- Sedes.
- Usuarios.
- Agentes.
- Pantallas.
- Gestionar contenido.
- TV live.
- Contenido.
- Settings / Seguridad.
- Portal cliente.

Validacion funcional:

- Login no se rompe.
- Logout no se rompe.
- Rutas admin/client siguen funcionando.
- Selects abren bien.
- Modales se ven bien.
- Toasts se ven bien.
- Graficos son legibles.
- No hay textos invisibles.
- No hay fondos blancos agresivos en dark mode.
- No hay previews oscurecidos incorrectamente.

## 16. Resultado esperado

El tema noche debe sentirse como una version operativa y pulida del CMS, no solo como colores invertidos.

Debe lograr:

- Menos fatiga visual.
- Buena legibilidad.
- Sidebar con toggle claro.
- Cards y tablas consistentes.
- Graficos legibles.
- Modales e inputs correctos.
- Previews multimedia intactos.
- Ningun cambio en backend ni contrato del Device Agent.

## 17. Decision recomendada

Conviene implementar el tema noche de forma incremental, empezando por infraestructura y componentes comunes.

No conviene hacerlo con cambios masivos pagina por pagina desde el inicio.

La ruta mas segura es:

```text
ThemeProvider + Sidebar toggle
  -> UI components
  -> Dashboard/charts
  -> Pages principales
  -> DeviceContentPage
```

Con esto se reduce el riesgo visual y se mantiene el CMS estable.
