# CMS Digital Signage

CMS web para carteleria digital de Unitek. Permite administrar clientes, sedes, pantallas, players y contenido multimedia. Tambien incluye una vista player para mostrar contenido en pantallas.

## Estado Actual

El proyecto esta en etapa MVP local.

Incluye:

- Frontend React + Vite + TypeScript.
- SPA con rutas para admin, cliente y player.
- Login real con JWT.
- Dashboard admin.
- Portal cliente.
- Workspace visual de pantallas por sede.
- Backend Express + TypeScript.
- Arquitectura backend MVC modular.
- Configuracion separada por entorno:
  - frontend en `.env`
  - backend en `server/.env`
- PostgreSQL con Knex.
- Upload/list/delete de media.
- Configuracion live con SSE.

No incluye aun:

- CRUD completo conectado a base de datos.
- Permisos reales por cliente.
- 2FA por correo.
- Produccion validada.

## Stack

- React
- Vite
- TypeScript
- Tailwind CSS
- React Router DOM
- Recharts
- Node.js
- Express
- Knex
- PostgreSQL

## Instalacion

```bash
npm install
```

Crear el `.env` del frontend y el `.env` del backend si no existen.

```bash
cp .env.example .env
cp server/.env.example server/.env
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item server/.env.example server/.env
```

## Ejecutar en Desarrollo

Frontend:

```bash
npm run dev
```

Backend:

```bash
npm run dev:server
```

URLs:

```text
http://localhost:5173
http://localhost:8080/api/health/db
```

## Ejecutar Compilado

```bash
npm run build:all
npm run server
```

App:

```text
http://localhost:8080
```

Player:

```text
http://localhost:8080/player
```

## Seeds de Desarrollo

```text
npm run seed:initial-admin
```

`INITIAL_ADMIN_*` se usa solo para bootstrap con `npm run seed:initial-admin`. El backend puede arrancar sin esas variables una vez creado el primer admin.

## Estructura

Frontend:

```text
src/
  App.tsx
  pages/
  layouts/
  components/
  features/
  hooks/
  lib/
  data/mock/
  types/
```

Backend:

```text
server/src/
  index.ts
  server.ts
  app.ts
  config/
  database/
  routes/
  modules/
  shared/
```

Modulo backend:

```text
modules/<feature>
  <feature>.routes.ts
  <feature>.controller.ts
  <feature>.service.ts
  <feature>.repository.ts
  <feature>.types.ts
```

Arquitectura backend:

```text
Feature-based Modular MVC
MVC modular organizado por feature/dominio
```

Nota: la carpeta `server/src/modules` agrupa features/dominios. Cada modulo contiene sus propios routes, controller, service, repository y types.

Flujo:

```text
request -> routes -> controller -> service -> repository -> database/file
```

## Base de Datos

Local default del backend:

```env
DATABASE_CLIENT=sqlite
DATABASE_URL=./runtime_data/cms.sqlite
```

Tambien esta preparado para:

- PostgreSQL
- MySQL

El cambio se hace desde `server/.env`.

## Scripts

```bash
npm run dev
npm run dev:server
npm run typecheck
npm run typecheck:client
npm run typecheck:server
npm run build
npm run build:server
npm run build:all
npm run server
```

## Documentacion

- `docs/project-overview.md`
- `docs/backend-architecture.md`
- `docs/device-integration.md`
- `docs/device-enrollment-state-machine.md`
- `docs/cms-player-backend-design.md`
- `docs/device-phase-1-implementation.md`
- `docs/digital-signage-system-design.md`
- `docs/pending-work.md`
- `docs/ADR/`
- `AGENTS.md`

## Regla de Deploy

Todo se trabaja local primero. Se despliega al servidor solo cuando el usuario lo aprueba explicitamente.
