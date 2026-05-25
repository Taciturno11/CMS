# Backend Architecture

Backend uses Node.js, Express and TypeScript with feature-based modular MVC. Current goal is keep existing MVP API stable while moving away from the old monolithic `server.js`.

The backend architecture is:

```text
Feature-based Modular MVC
```

In Spanish:

```text
MVC modular organizado por feature/dominio
```

The folder is named `modules`, but each folder inside it is a feature/domain.

## Runtime

- Source: `server/src`
- Build output: `server/dist`
- Compatibility entrypoint: `server.js`
- Static frontend build: `dist`
- Runtime config: `runtime_data/signage-config.json`
- Uploaded media: `uploads`
- Local database: `runtime_data/cms.sqlite`
- Environment file: `server/.env`

## Commands

```bash
npm run dev:server
npm run typecheck:server
npm run build:server
npm run build:all
npm run server
```

`npm run server` runs compiled backend through `server.js`, so run `npm run build:server` first when backend source changes.

## Environment

Use `server/.env` for backend local configuration. Keep `server/.env` private. Commit only `server/.env.example`.

```env
NODE_ENV=development
HOST=0.0.0.0
PORT=8080
BODY_LIMIT=10mb
MAX_FILE_SIZE=209715200
DATABASE_CLIENT=sqlite
DATABASE_URL=./runtime_data/cms.sqlite
```

Database is configured from `server/src/config/env.ts`.

Supported clients:

- `sqlite`: default local development, no external DB server.
- `postgres`: use `DATABASE_URL=postgres://user:password@host:5432/database`.
- `mysql`: use `DATABASE_URL=mysql://user:password@host:3306/database`.

The app uses Knex in `server/src/database`, so repositories should depend on the database connection, not on a specific database engine.

## Modules

```text
server/src
  app.ts
  index.ts
  server.ts
  config/
    env.ts
  database/
    database.client.ts
    database.migrations.ts
    database.service.ts
    database.types.ts
  routes/
    index.routes.ts
  modules/
    config/
      config.controller.ts
      config.repository.ts
      config.routes.ts
      config.service.ts
    media/
      media.controller.ts
      media.routes.ts
      media.service.ts
      media.types.ts
      media.upload.ts
    health/
      health.controller.ts
      health.routes.ts
  shared/
    async-handler.ts
    error-handler.ts
    files.ts
    network.ts
```

`index.ts` is the entrypoint. `server.ts` prepares runtime folders, connects database and starts the HTTP server. `app.ts` only defines the Express app, middlewares and route mounting.

## Current API

- `GET /api/health`
- `GET /api/health/db`
- `GET /api/config`
- `POST /api/config`
- `GET /api/config/stream`
- `GET /api/media`
- `POST /api/media/upload`
- `DELETE /api/media/:filename`
- Static media: `/uploads/*`

## MVC Modular Pattern

Each feature/domain lives inside `server/src/modules/<feature>`.

- `*.routes.ts`: maps URLs to controller methods.
- `*.controller.ts`: receives `req/res`, returns HTTP response.
- `*.service.ts`: business logic.
- `*.repository.ts`: persistence access, when needed.
- `*.types.ts`: module contracts and data shapes.

Request flow:

```text
Request -> routes -> controller -> service -> repository -> database/file
```

Global route mounting lives in `server/src/routes/index.routes.ts`. Express app only mounts `/api`, uploads, static frontend and error handler.

## Why `modules` Means Feature

`server/src/modules` groups complete domain modules:

```text
modules/devices
modules/media
modules/config
modules/health
```

This is not a global layered architecture like:

```text
controllers/
services/
repositories/
routes/
```

We keep each feature together because the CMS will grow by domains:

```text
auth
clients
locations
screens
players
content
schedules
devices
```

`features` would also be a valid folder name, but `modules` is common in backend projects and means a complete functional module.

## Next Backend Milestones

- Add real authentication and authorization.
- Add modules for clients, locations, screens, players, schedules and incidents.
- Replace frontend mock data with API data.
- Add API validation layer.
- Add migrations and seed data.
