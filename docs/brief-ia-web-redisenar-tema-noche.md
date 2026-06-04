# Brief para IA web: redisenar tema noche del CMS

## 1. Contexto del proyecto

Estamos trabajando en un CMS de carteleria digital para Unitek.

Stack:

- Frontend: React + Vite + TypeScript + Tailwind CSS.
- Backend: Node.js + Express + TypeScript + Knex.
- Base de datos: PostgreSQL.
- Arquitectura backend: MVC modular por feature.

El CMS administra:

- clientes,
- sedes,
- usuarios,
- agentes/devices,
- pantallas HDMI,
- contenido multimedia,
- configuracion de seguridad,
- configuracion para Device Agent.

El objetivo de esta solicitud es mejorar **solo la estetica del tema noche**.

No se debe tocar backend.
No se debe tocar `/device/*`.
No se debe tocar base de datos.
No se debe cambiar ninguna logica funcional.

## 2. Estado actual del tema noche

Ya existe una primera implementacion funcional del tema noche.

Actualmente hay:

- `ThemeProvider`.
- Persistencia en `localStorage`.
- Toggle en la parte inferior del sidebar.
- Clases `body.theme-light` y `body.theme-dark`.
- CSS dark mode en `src/index.css`.
- Componentes base marcados con clases semanticas como:
  - `app-shell`,
  - `app-sidebar`,
  - `app-header`,
  - `app-card`,
  - `app-stat`,
  - `app-input`,
  - `app-select-*`,
  - `app-table`,
  - `app-modal`,
  - `app-button-*`,
  - `app-theme-toggle`.

El problema no es funcional.

El problema es estetico:

```text
El tema noche actual se ve poco refinado, pesado y no suficientemente profesional.
```

Queremos que se vea como un dashboard SaaS operativo moderno:

- sobrio,
- limpio,
- elegante,
- legible,
- con buen contraste,
- sin parecer un simple invertido de colores,
- sin fondos blancos agresivos,
- sin demasiada saturacion,
- sin sombras pesadas,
- sin perder jerarquia visual.

## 3. Archivos clave

Estos son los archivos principales que se deben considerar para proponer los cambios:

```text
src/index.css
src/App.tsx
src/providers/ThemeProvider.tsx
src/hooks/useChartTheme.ts
src/components/layout/Shell.tsx
src/components/layout/Sidebar.tsx
src/components/layout/Header.tsx
src/components/ui/Card.tsx
src/components/ui/Button.tsx
src/components/ui/Input.tsx
src/components/ui/Select.tsx
src/components/ui/Table.tsx
src/components/ui/Modal.tsx
src/components/ui/Pagination.tsx
src/components/ui/LoadingScreen.tsx
src/components/admin/adminShared.tsx
src/components/admin/AdminDashboardView.tsx
src/pages/client/DashboardPage.tsx
```

Documentacion interna relacionada:

```text
docs/tema-noche-plan-implementacion.md
```

## 4. Estructura visual actual

La app autenticada usa esta estructura:

```text
App
  ThemeProvider
    BrowserRouter
      AdminLayout / ClientLayout
        Shell
          Sidebar
          Header
          main content
```

`Shell.tsx`:

```tsx
export default function Shell({ children, header, sidebar }: ShellProps) {
  return (
    <div className="app-shell min-h-screen bg-[#f6f8fb] font-['Inter'] text-sm text-slate-900">
      <div className="min-h-screen lg:flex">
        {sidebar}
        <div className="min-w-0 flex-1">
          {header}
          <main className="px-4 py-6 md:px-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
```

`Sidebar.tsx` contiene el toggle al final:

```tsx
<button
  className="app-theme-toggle ..."
  type="button"
  onClick={toggleTheme}
>
  <MaterialIcon>{isDark ? "light_mode" : "dark_mode"}</MaterialIcon>
  <span>{isDark ? "Tema claro" : "Tema noche"}</span>
</button>
```

`ThemeProvider.tsx` aplica:

```tsx
document.body.classList.remove("theme-light", "theme-dark");
document.body.classList.add(`theme-${theme}`);
window.localStorage.setItem("cms-theme", theme);
```

## 5. CSS actual relevante

Actualmente el dark mode depende principalmente de `src/index.css`.

Ejemplo actual:

```css
body.theme-dark {
  background: #020617;
  color: #e2e8f0;
}

body.theme-dark .app-shell {
  background: linear-gradient(180deg, #020617 0%, #0f172a 100%);
  color: #e2e8f0;
}

body.theme-dark .app-sidebar,
body.theme-dark .app-header,
body.theme-dark .app-card,
body.theme-dark .app-stat,
body.theme-dark .app-table,
body.theme-dark .app-modal {
  border-color: #1e293b !important;
  background: rgba(15, 23, 42, 0.92) !important;
  color: #e2e8f0 !important;
  box-shadow: 0 20px 45px rgba(2, 6, 23, 0.35);
}
```

Problema:

- Mucho `#0f172a` repetido.
- Sidebar, cards y header se sienten demasiado parecidos.
- Las sombras son pesadas.
- Hay poca diferenciacion entre fondo, superficies y elementos interactivos.
- Algunos acentos pueden verse demasiado duros.
- Algunos overrides con `!important` son necesarios, pero hay que ordenarlos mejor.

## 6. Resultado visual deseado

Queremos un dark mode mas fino.

Estilo deseado:

```text
Dashboard SaaS moderno para operacion.
No gamer.
No neon.
No negro puro excesivo.
No morado dominante.
No gradientes llamativos.
No blur decorativo.
No cards flotando sin necesidad.
```

Sensacion buscada:

- profesional,
- estable,
- confiable,
- limpio,
- facil de leer,
- con buena separacion visual,
- con acentos azules Unitek bien usados.

## 7. Paleta sugerida

Puedes proponer otra mejor, pero esta es una buena base:

```css
--dark-page: #0b1120;
--dark-page-soft: #0f172a;
--dark-sidebar: #08111f;
--dark-header: rgba(15, 23, 42, 0.86);
--dark-surface: #111827;
--dark-surface-soft: #172033;
--dark-surface-muted: #1e293b;
--dark-border: #273449;
--dark-border-soft: #1e293b;
--dark-text: #f8fafc;
--dark-text-muted: #cbd5e1;
--dark-text-subtle: #94a3b8;
--dark-text-disabled: #64748b;
--dark-blue: #3b82f6;
--dark-blue-soft: rgba(59, 130, 246, 0.14);
--dark-blue-border: rgba(96, 165, 250, 0.28);
```

Pero no basta con cambiar colores. Tambien debe ajustarse:

- sombras,
- bordes,
- hover states,
- estados activos,
- inputs,
- tablas,
- modales,
- selects,
- badges,
- charts.

## 8. Componentes a mejorar

### Shell

Debe tener un fondo nocturno sobrio.

Recomendacion:

- Evitar negro puro completo.
- Usar fondo uniforme o gradiente muy sutil.
- No usar orbes, blobs ni decoracion.

### Sidebar

Debe diferenciarse del contenido.

Debe:

- tener fondo un poco mas oscuro que las cards;
- mantener bordes sutiles;
- tener nav active claro;
- hover suave;
- toggle de tema elegante abajo;
- verse bien expandido y colapsado.

### Header

Debe:

- sentirse sticky y separado del contenido;
- no ser una franja blanca adaptada;
- usar transparencia sobria si aporta;
- mantener legibilidad de usuario/menu.

### Cards

Debe:

- evitar sombras grandes;
- usar bordes mas importantes que sombras;
- fondo surface consistente;
- buena jerarquia de titulos/subtitulos.

### Inputs / Selects

Debe:

- tener fondo oscuro real;
- borde visible;
- focus azul suave;
- placeholder legible;
- menus del select tambien oscuros.

Importante:

`Select.tsx` renderiza el menu con `createPortal(..., document.body)`, por eso las reglas dark deben usar `body.theme-dark .app-select-menu`.

### Tablas

Debe:

- header oscuro pero diferenciado;
- filas con separadores sutiles;
- hover no muy brillante;
- textos secundarios legibles.

### Modales

Debe:

- tener surface elevada;
- backdrop consistente;
- sin fondo blanco;
- inputs internos tambien dark.

### Badges / estados

Los estados deben seguir distinguiendose:

- success,
- warning,
- danger,
- neutral,
- active nav.

Pero deben ser suaves, no saturados.

### Graficos

Los graficos usan Recharts.

Ya existe:

```text
src/hooks/useChartTheme.ts
```

Se puede ajustar ahi:

```ts
axis
grid
label
tooltipBackground
tooltipBorder
tooltipText
```

Queremos:

- grilla sutil;
- labels legibles;
- barras con buen contraste;
- tooltip oscuro.

## 9. Restricciones obligatorias

No tocar:

- backend,
- `/device/*`,
- base de datos,
- auth,
- 2FA,
- SMTP,
- media API,
- config API,
- contrato JSON del Device Agent.

No cambiar:

- rutas,
- estructura de datos,
- endpoints,
- logica funcional,
- flujo de login,
- flujo de devices,
- flujo de contenido,
- flujo TV live.

No hacer:

- filtros globales tipo `filter: invert(...)`;
- oscurecer imagenes/videos subidos por el usuario;
- aplicar blur global;
- cambiar previews multimedia;
- romper `/player`.

## 10. Lo que necesito que entregue la IA

Necesito una propuesta concreta y accionable.

Formato esperado:

```text
1. Diagnostico visual breve.
2. Paleta final propuesta.
3. Cambios concretos para src/index.css.
4. Cambios concretos para componentes si hacen falta.
5. Explicacion de por que mejora.
6. Lista de validaciones visuales.
```

Idealmente entregar bloques de CSS listos para reemplazar o agregar.

Prioridad:

1. `src/index.css`
2. `Sidebar.tsx` solo si hace falta ajustar clases
3. `Header.tsx` solo si hace falta ajustar clases
4. Componentes UI solo si hace falta ajustar clases semanticas

## 11. Criterio de aceptacion

El tema noche debe verse:

- mas profesional;
- menos pesado;
- con mejor separacion entre sidebar/header/cards;
- con hover states suaves;
- con textos legibles;
- con inputs/selects correctos;
- con modales oscuros;
- con tablas legibles;
- con graficos legibles;
- sin afectar previews multimedia.

Debe conservar:

- toggle en sidebar;
- persistencia del tema;
- modo claro actual;
- funcionalidad existente.

## 12. Nota importante para quien implemente

El resultado de esta IA sera revisado e implementado por Codex en el repo local.

No necesita ejecutar codigo.
No necesita tocar backend.
Debe entregar instrucciones claras y CSS concreto.
