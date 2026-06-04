# AGENTS.md

## Project

Digital signage CMS for Unitek.

Current repo:

```text
C:\Users\marti\OneDrive\Escritorio\Proyectos_Martin\CMS
```

Do not use context from `gestion_tareas`.

## Communication

User prefers Spanish. Keep answers direct, practical and aligned with the current CMS state.

## Current State

- Frontend: React + Vite + TypeScript + Tailwind.
- Backend: Node.js + Express + TypeScript + Knex.
- Active DB: PostgreSQL.
- Backend architecture: Feature-based Modular MVC.
- Auth real already works.
- JWT already works.
- 2FA by email already works.
- Roles: `admin_unitek` and `usuario_cliente`.
- Admin core already uses real data:
  - Dashboard,
  - Clients,
  - Locations,
  - Users,
  - Agents,
  - Screens,
  - Content,
  - Settings/Security.
- Scheduling and Incidents are hidden from the MVP sidebar because they are still mock/placeholder.

## Device Agent Contract

`/device/*` is the public contract used by the Device Agent. Do not touch it without an explicit decision.

Source of truth for the current contract:

```text
docs/device-agent-contract-current.md
```

Important rules:

- CMS = central brain.
- Device Agent = local software on Android Box / mini PC.
- Screens = HDMI/TV/monitor outputs.
- Capture devices = video inputs/capture cards.
- `device_id` is persistent identity.
- `enrollment_code` is used for activation/linking.
- Official states:
  - `provisioning`
  - `identify_screens`
  - `ready`
- Do not create new Agent states without confirmation.
- Do not protect `/device/*` with user JWT.
- Do not hardcode `HDMI-1` or `HDMI-2`.
- The Agent can report X screens and X capture devices.
- For `tv_publicidad` / `tv_live` with overlay `position: "L"`, the CMS sends the original media file in `overlay.content.source`; it must not generate or send `generated/l-overlays/...`. The Agent renders the L shape using `position: "L"` plus `size.left_percent` and `size.bottom_percent`.

## /device/capabilities

Updated confirmed payload shape:

```json
{
  "device_id": "d650a484-d18e-49a8-ba5c-c4d488a6cc06",
  "screens": [
    {
      "output": "HDMI-1",
      "resolution": "1920x1080",
      "x": 0,
      "y": 0
    }
  ],
  "capture_devices": [
    {
      "id": "hdmi_capture_1",
      "device": "/dev/video0",
      "name": "uvcvideo"
    }
  ]
}
```

Rules:

- `screens` are output displays.
- `capture_devices` are input capture devices.
- Do not store capture devices inside `device_screens`.
- Do not treat `hdmi_capture_1` as a screen.
- `device_screens` is only for HDMI/display outputs.
- Capture devices must be modeled separately in a future phase.
- Do not automatically delete screens or capture devices yet.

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
  <feature>.validation.ts
```

Request flow:

```text
route -> controller -> service -> repository -> database/file
```

Do not reorganize backend into global `controllers/`, `services/`, `repositories/` folders unless the user explicitly asks.

## Commands

```bash
npm install
npm run dev
npm run dev:server
npm run typecheck
npm run build:server
npm run build:all
npm run server
```

## Important Rules

- Do not deploy to `72.60.138.218` unless user asks.
- Do not commit `.env`, `server/.env`, `runtime_data`, `uploads`, `dist` or `server/dist`.
- Use `apply_patch` for manual edits.
- Run `npm run typecheck` after code changes.
- Backend changes should also pass `npm run build:server`.
- Do not touch `/device/*` casually.
- Keep mock modules only where backend is not real yet.
- Replace mocks gradually with API calls.
- Do not use Prisma in this CMS.

## Server Deploy (72.60.138.218)

### CRITICAL: Kill zombie processes before restart

The server has a known issue: `systemctl restart` does NOT always kill the old Node process. The old process keeps port 8080 and the new one silently fails to bind. This means your new code NEVER runs.

**Always do this deploy sequence:**

```bash
# 1. Build local
npm run build:all

# 2. SCP frontend
scp -r dist root@72.60.138.218:/opt/cms-signage/

# 3. SCP backend (entire server/dist/ content to ROOT, not to server/dist/)
scp -r server/dist/. root@72.60.138.218:/opt/cms-signage/

# 4. Kill ALL Node processes on port 8080
ssh root@72.60.138.218 "fuser -k 8080/tcp"

# 5. Wait for systemd auto-restart, then verify
ssh root@72.60.138.218 "sleep 3 && curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/"
# Should return 200

# 6. Verify API
ssh root@72.60.138.218 "curl -s http://127.0.0.1:8080/api/locations"
# Should return {"error":"Token no proporcionado."}
```

### CRITICAL: Never overwrite config/env.js on server

The compiled `server/dist/config/env.js` uses relative paths (`../../..`) that work in dev but BREAK in production because the server runs from the root `/opt/cms-signage/`, not from `server/dist/`.

The server has `ROOT_DIR=/opt/cms-signage` set as a systemd Environment variable. The source code (`server/src/config/env.ts`) uses this to compute correct paths. But the compiled file on the server may need manual fixes if you overwrite it.

**If the server returns 404 for the SPA or uses SQLite instead of PostgreSQL:**
```bash
# Fix rootDir and serverDir in the compiled config
ssh root@72.60.138.218 "sed -i 's|\.\./\.\./\.\.|\.\.|' /opt/cms-signage/config/env.js"
```

### Server paths

| Local (source) | Compiled (server/dist) | Server runtime (deployed) |
|---|---|---|
| `server/src/config/env.ts` | `server/dist/config/env.js` | `/opt/cms-signage/config/env.js` |
| `server/src/routes/` | `server/dist/routes/` | `/opt/cms-signage/routes/` |
| `server/src/modules/` | `server/dist/modules/` | `/opt/cms-signage/modules/` |
| `dist/` (Vite build) | - | `/opt/cms-signage/dist/` |

## Required Context Docs

When starting from a fresh chat and user asks to read project context, read these first:

- `docs/contexto-completo-avances-actuales.md`
- `docs/device-agent-contract-current.md`
- `docs/tv-live-forma-l-overlay.md`
- `docs/contexto-actual-codex-2026-05-25.md`
- `docs/backend-architecture.md`
- `docs/device-enrollment-state-machine.md`
- `docs/cms-player-backend-design.md`
- `docs/device-phase-1-implementation.md`
- `docs/ADR/0009-feature-based-mvc-folder-naming.md`
- `docs/ADR/0010-cms-player-integration-contract.md`
- `docs/ADR/0011-device-mode-owned-by-agent.md`

## Current Technical Gaps

- Persist `capture_devices` separately.
- Implement stale screens safely.
- Implement stale capture devices safely.
- Add hardware alerts in admin UI.
- Device token/API key for `/device/*`.
- Config/assets checksum and cache manifest.
- Real scheduling.
- Real incidents.
- Client portal real data completion.
