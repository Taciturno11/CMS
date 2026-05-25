# AGENTS.md

## Project

Digital signage CMS for Unitek. React frontend plus Node/Express backend. Current work happens locally first; deploy to server only when user explicitly approves.

## Communication

User prefers Spanish. Keep answers direct and practical.

## Tech Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS, React Router DOM, Recharts.
- Backend: Node.js, Express, TypeScript, Knex.
- Local DB: SQLite in `runtime_data/cms.sqlite`.
- Future DB options: PostgreSQL or MySQL via `.env`.

## Commands

```bash
npm install
npm run dev
npm run dev:server
npm run typecheck
npm run build:all
npm run server
```

## Local Credentials

```text
admin / admin
cliente / cliente
```

These are frontend demo credentials only.

## Architecture

Frontend SPA:

```text
src/pages
src/layouts
src/components
src/features
src/hooks
src/lib
src/data/mock
```

Backend modular MVC:

```text
server/src/modules/<feature>
  <feature>.routes.ts
  <feature>.controller.ts
  <feature>.service.ts
  <feature>.repository.ts
  <feature>.types.ts
```

Architecture name:

```text
Feature-based Modular MVC
```

Spanish:

```text
MVC modular organizado por feature/dominio
```

`server/src/modules` is the feature/domain grouping folder. Do not reorganize into global `controllers/`, `services/`, `repositories/` folders unless user explicitly asks.

Request flow:

```text
route -> controller -> service -> repository -> database/file
```

## Important Rules

- Do not deploy to `72.60.138.218` unless user asks.
- Do not commit `.env`, `runtime_data`, `uploads`, `dist` or `server/dist`.
- Use `apply_patch` for manual edits.
- Run `npm run typecheck` after code changes.
- Backend changes should also pass `npm run build:server`.
- Keep frontend mock data until related backend module exists.
- Replace mock modules gradually with API calls.

## Required Context Docs

When starting from a fresh chat and user says "lee toda la documentacion", read these first:

- `docs/project-overview.md`
- `docs/device-enrollment-state-machine.md`
- `docs/cms-player-backend-design.md`
- `docs/device-phase-1-implementation.md`
- `docs/digital-signage-system-design.md`
- `docs/backend-architecture.md`
- `docs/pending-work.md`
- `docs/ADR/`
- `docs/ADR/0009-feature-based-mvc-folder-naming.md`
- `docs/ADR/0011-device-mode-owned-by-agent.md`

The most important current device document is:

```text
docs/device-enrollment-state-machine.md
```

The most complete backend/player design is:

```text
docs/cms-player-backend-design.md
```

Current device backend implementation details:

```text
docs/device-phase-1-implementation.md
```

It contains the agreed Device Agent state machine:

```text
provisioning -> identify_screens -> ready
```

Do not change these state names without user/team confirmation.

## Useful Docs

- `docs/project-overview.md`
- `docs/backend-architecture.md`
- `docs/device-integration.md`
- `docs/device-enrollment-state-machine.md`
- `docs/cms-player-backend-design.md`
- `docs/device-phase-1-implementation.md`
- `docs/digital-signage-system-design.md`
- `docs/pending-work.md`
- `docs/ADR/`

## Current Gaps

- Backend auth not implemented.
- Frontend login still mock.
- Admin/client CRUD still mostly mock.
- No real permission system yet.
- No production DB selected yet.

## Device Test Endpoint

Local endpoint:

```text
POST /device/register
```

Payload:

```json
{
  "device": {
    "device_id": "",
    "enrollment_code": ""
  }
}
```

Debug latest:

```text
GET /device/config/last
```

## Device Enrollment Protocol

Hardware teammate is building a Linux Device Agent for mini PCs in venues. It does not use the CMS web UI. It talks to backend APIs.

Current agreed states:

```text
provisioning
identify_screens
ready
```

Meaning:

- `provisioning`: device is not yet assigned; agent displays activation/enrollment code, for example `BEBI-P6DJ`.
- `identify_screens`: device has been registered; agent sends connected screens/outputs to CMS.
- `ready`: layout/configuration confirmed; agent can download config/media and reproduce content.

Important:

- Information sent by agent must be stored in DB with `enrollment_code`.
- `POST /device/register` currently returns `{ "state": "provisioning" }`.
- Next implementation should persist real device rows, generate/save `enrollment_code`, return it to agent, and support transitions to `identify_screens` and `ready`.
- Source of truth: `docs/device-enrollment-state-machine.md`.

Device mode rule:

- `1 device/agent = 1 business_model + 1 mode`.
- The mode belongs to the agent, not to each screen.
- `individual`: all screens are individual; each screen may have different content.
- `videowall`: all screens form one canvas.
- `tv_live`: the agent works as capture/TV live with overlays.
- Do not allow mixed modes inside the same agent. Source ADR: `docs/ADR/0011-device-mode-owned-by-agent.md`.
