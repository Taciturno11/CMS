# Project Overview

## Purpose

This project is a digital signage CMS for restaurants and commercial locations. It is being built for Unitek as a control center to manage clients, locations, screens, players and media content.

The product has two main user experiences:

- Unitek admin portal: manages all clients and global operations.
- Client portal: lets each client manage its own locations, screens and content.

It also includes a player view used by displays:

- `/player`: fullscreen signage output for TVs, Android boxes or local screen players.

## Current State

Frontend is more advanced than backend.

Frontend currently includes:

- React + Vite + TypeScript SPA.
- Login demo.
- Admin dashboard and section pages.
- Client dashboard and location screen workspace.
- Collapsible sidebar and shared shell layout.
- Mock data for demo flows.
- Player view.
- Media/config API client helpers.

Backend currently includes:

- Express + TypeScript.
- Modular MVC structure.
- Local `.env` configuration.
- SQLite local DB connection through Knex.
- Initial database migrations.
- Media upload/list/delete.
- Config read/write.
- SSE config stream.
- Health checks.
- Static frontend serving from `dist`.
- Device communication validation endpoint.
- Initial public device register endpoint returning `state: provisioning`.

## Important Limitations

- Auth is still demo-only in frontend.
- Users and roles are not yet validated by backend.
- Most admin/client data still comes from mock files.
- Database schema is only initial foundation.
- No production deployment should happen without explicit user approval.

## Key Commands

Install:

```bash
npm install
```

Frontend dev:

```bash
npm run dev
```

Backend dev:

```bash
npm run dev:server
```

Build frontend and backend:

```bash
npm run build:all
```

Run compiled backend:

```bash
npm run server
```

Typecheck:

```bash
npm run typecheck
```

## Local URLs

Frontend dev server:

```text
http://localhost:5173
```

Compiled backend app:

```text
http://localhost:8080
```

API health:

```text
http://localhost:8080/api/health
http://localhost:8080/api/health/db
```

Device communication test:

```text
http://localhost:8080/device/register
http://localhost:8080/device/config/last
```

Player:

```text
http://localhost:8080/player
```

## Demo Credentials

```text
admin / admin
cliente / cliente
```

These are temporary and must be replaced by backend auth.

## Architecture Summary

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

Backend architecture:

```text
Feature-based Modular MVC
```

Spanish:

```text
MVC modular organizado por feature/dominio
```

Important naming note:

```text
server/src/modules
```

means feature/domain modules. It is intentionally not organized by global folders like `controllers/`, `services/`, `repositories/`.

Backend module pattern:

```text
modules/<feature>
  <feature>.routes.ts
  <feature>.controller.ts
  <feature>.service.ts
  <feature>.repository.ts
  <feature>.types.ts
```

## Next Build Priorities

1. Real device table and register flow.
2. Persist `device_id` + `enrollment_code`.
3. CMS view to activate enrollment code.
4. `identify_screens` state and `POST /device/capabilities`.
5. Layout confirmation flow.
6. `ready` state and minimal config JSON.
7. Assets with checksum/cache manifest.
8. Heartbeat/status monitoring.
9. Backend auth with users in DB.
10. Replace frontend demo login with API login.
