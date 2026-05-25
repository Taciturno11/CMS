# ADR 0002: Use Express, TypeScript and Modular MVC for the Backend

## Status

Accepted

## Context

The old backend was a single `server.js`. That worked for the MVP, but it mixed Express setup, routes, upload logic, config storage, SSE and static file serving.

The backend now needs to grow into real CMS modules: auth, clients, locations, screens, players, content, schedules and incidents.

## Decision

Use Express with TypeScript and a modular MVC structure.

Each module keeps its own files:

```text
modules/<feature>
  <feature>.routes.ts
  <feature>.controller.ts
  <feature>.service.ts
  <feature>.repository.ts
  <feature>.types.ts
```

Request flow:

```text
request -> routes -> controller -> service -> repository -> database/file
```

## Consequences

Benefits:

- Easy to understand for new developers.
- Keeps code close to the feature it belongs to.
- Prevents a new giant `server.js`.
- Easy path to add modules gradually.

Tradeoffs:

- Slightly more files than a single-file MVP.
- We must keep responsibilities clear.

## Current Modules

- `health`: API and database health checks.
- `config`: signage config and SSE stream.
- `media`: upload, list and delete media files.
