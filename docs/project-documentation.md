# Documentacion del proyecto CMS Digital Signage

Fecha de referencia: 2026-05-14

## Resumen

Este proyecto es un CMS web para carteleria digital orientado a restaurantes y operaciones multi-sede. La aplicacion tiene dos experiencias principales:

- Panel administrador Unitek: centro de control para gestionar clientes, sedes, pantallas, players, contenido, programacion e incidencias.
- Portal cliente: vista para que cada cliente vea sus sedes, pantallas, distribucion visual y contenido por sede/pantalla.

Tambien existe un modo player para reproducir contenido en pantallas.

## Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- React Router DOM
- Recharts
- Node.js + Express
- Multer para subida de archivos

## Tipo de aplicacion

La aplicacion frontend es una SPA.

El enrutamiento principal se maneja con `react-router-dom` desde `src/App.tsx`.

Rutas principales:

- `/admin/dashboard`
- `/admin/users`
- `/admin/clients`
- `/admin/locations`
- `/admin/screens`
- `/admin/players`
- `/admin/content`
- `/admin/scheduling`
- `/admin/incidents`
- `/admin/settings`
- `/client/dashboard`
- `/client/locations`
- `/client/screens`
- `/client/content`
- `/client/scheduling`
- `/client/support`
- `/player`

Adicionalmente, `src/lib/appMode.ts` mantiene compatibilidad con modo player por query param.

## Autenticacion actual

La autenticacion actual es demo/local.

Archivo principal:

- `src/hooks/useAuthSession.ts`

Credenciales demo:

- Administrador: `admin / admin`
- Cliente: `cliente / cliente`

Persistencia actual:

- `localStorage`
- `digital-signage-authenticated`
- `digital-signage-auth-role`

No existe auth real contra backend ni base de datos.

## Estructura frontend

La estructura actual ya es modular.

```text
src/
  App.tsx
  main.tsx
  index.css
  components/
    admin/
    client/
    layout/
    ui/
    PlayerView.tsx
  data/
    mock/
  features/
    admin/
    clients/
    content/
    incidents/
    locations/
    players/
    scheduling/
    screens/
    users/
  hooks/
  layouts/
    admin/
    client/
  lib/
  pages/
    admin/
    client/
  types/
```

## Layouts

### Admin layout

Archivo:

- `src/layouts/admin/AdminLayout.tsx`

Usa:

- `Shell`
- `Header`
- `Sidebar`
- `Outlet`

El sidebar admin usa la navegacion definida en:

- `src/components/admin/adminShared.tsx`

### Client layout

Archivo:

- `src/layouts/client/ClientLayout.tsx`

Usa:

- `Shell`
- `Header`
- `Sidebar`
- `Outlet`

La navegacion cliente esta en:

- `src/layouts/client/clientNavigation.ts`

## Componentes compartidos

### Layout

- `src/components/layout/Shell.tsx`
- `src/components/layout/Header.tsx`
- `src/components/layout/Sidebar.tsx`

### UI

- `src/components/ui/Badge.tsx`
- `src/components/ui/Button.tsx`
- `src/components/ui/Card.tsx`
- `src/components/ui/Input.tsx`
- `src/components/ui/LoadingScreen.tsx`
- `src/components/ui/Table.tsx`

### Admin

- `src/components/admin/AdminDashboardView.tsx`
- `src/components/admin/AdminSectionViews.tsx`
- `src/components/admin/DashboardSidePanel.tsx`
- `src/components/admin/adminShared.tsx`

### Cliente

- `src/components/client/ClientPanel.tsx`

Nota: existe trabajo reciente en `ClientPanel.tsx`, pero la estructura nueva tambien contiene paginas cliente bajo `src/pages/client`. Conviene alinear ambas rutas para evitar duplicidad.

## Data mock

Datos demo actuales:

- `src/data/mock/adminMockData.ts`
- `src/data/mock/clientMockData.ts`

Estos datos alimentan dashboards, clientes, sedes, pantallas, players, incidencias, campanas y layout visual de pantallas.

## Funcionalidades admin actuales

El panel admin muestra vistas modulares para:

- Dashboard global
- Usuarios
- Clientes
- Sedes
- Pantallas
- Players
- Contenido
- Programacion
- Incidencias
- Configuracion

El dashboard incluye metricas y graficos con Recharts.

## Funcionalidades cliente actuales

El portal cliente contempla:

- Vista de sedes del cliente
- Estado online/offline de pantallas
- Layout visual tipo pizarra
- Edicion de distribucion de pantallas
- Agregar pantallas
- Borrar pantallas
- Redimensionar pantallas
- Subir contenido por sede
- Asignar contenido a toda la sede o pantalla especifica
- Previsualizacion de contenido dentro de la pantalla

## Player

Archivos relacionados:

- `src/pages/PlayerPage.tsx`
- `src/components/PlayerView.tsx`

El player reproduce el estado de signage. Su sincronizacion depende de la API local de configuracion.

## Backend actual

Existe backend simple en:

- `server.js`

Puerto:

- `8080`

Funciones actuales:

- Servir `dist`
- Servir `uploads`
- Guardar configuracion local
- Subir media
- Listar media
- Borrar media
- SSE para config

Endpoints:

- `GET /api/config`
- `POST /api/config`
- `GET /api/config/stream`
- `POST /api/media/upload`
- `GET /api/media`
- `DELETE /api/media/:filename`
- `GET /uploads/*`

Persistencia actual:

- `runtime_data/signage-config.json`
- `uploads/`

No existe base de datos real.

## Scripts

Desde `package.json`:

```powershell
npm run dev
npm run build
npm run typecheck
npm run preview
npm run server
npm run start:signage
```

Uso recomendado desarrollo:

```powershell
npm run server
npm run dev
```

Uso build/produccion local:

```powershell
npm run start:signage
```

## Estado arquitectonico

El proyecto ya avanzo hacia arquitectura modular:

- Rutas separadas por rol.
- Layouts separados.
- Paginas separadas.
- UI compartida.
- Features con tipos por dominio.
- Data mock aislada.
- Hooks separados.

La base ya es mejor que un `App.tsx` monolitico.

## Riesgos actuales

- Auth demo no segura.
- Persistencia parcial.
- Data mock todavia domina varias pantallas.
- Backend no modela dominio real.
- Posible duplicidad entre `ClientPanel.tsx` y paginas nuevas bajo `src/pages/client`.
- README esta desactualizado frente a la arquitectura actual.
