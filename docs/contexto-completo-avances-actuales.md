# Contexto completo y avances actuales del CMS

Fecha de referencia: 2026-05-27

## 1. Resumen ejecutivo

Este proyecto es un CMS de carteleria digital para Unitek.

El objetivo es administrar desde una plataforma central:

- clientes,
- sedes,
- usuarios,
- agentes/devices,
- pantallas detectadas,
- contenido multimedia,
- layouts,
- configuracion operativa,
- monitoreo del parque instalado.

La arquitectura separa dos mundos:

```text
CMS Unitek
  Frontend web + backend API + PostgreSQL.
  Administra clientes, sedes, usuarios, agentes, pantallas, contenido y configuracion.

Device Agent
  Software local en Android Box / mini PC.
  Detecta hardware, consulta configuracion, cachea assets y reproduce contenido.
```

Idea principal:

```text
CMS = cerebro central
Device Agent = reproductor inteligente local
Pantallas = salidas HDMI/TV/monitor
Capturadoras = entradas de video para TV + publicidad
```

El CMS no controla directamente el hardware HDMI. El backend entrega estado, configuracion y archivos; el Agent interpreta y ejecuta localmente.

## 2. Producto y usuarios

El producto tiene tres experiencias principales:

```text
Admin Unitek
  Panel interno para operar todo el sistema.

Portal Cliente
  Vista para usuarios asociados a un cliente.

Device Agent
  Software local que se comunica con /device/*.
```

Rutas frontend principales:

```text
/admin/*
/client/*
/player
```

Estado real de autenticacion:

- Ya existe auth real con email/password.
- Ya existe JWT.
- Ya existe 2FA opcional por correo.
- Las credenciales demo `admin/admin` y `cliente/cliente` ya no son el flujo principal.
- Los roles actuales son `admin_unitek` y `usuario_cliente`.

## 3. Stack tecnico

Frontend:

```text
React
Vite
TypeScript
Tailwind CSS
React Router DOM
Recharts
lucide-react
```

Backend:

```text
Node.js
Express
TypeScript
Knex
PostgreSQL
Multer para uploads
JWT
bcryptjs
Nodemailer para 2FA por correo
```

Persistencia activa:

```text
PostgreSQL
```

SQLite puede aparecer como soporte historico o de desarrollo en algunos archivos, pero la base objetivo y activa del CMS actual es PostgreSQL.

Configuracion:

```text
server/.env
server/.env.example
```

El frontend solo debe conocer variables publicas `VITE_*`.

## 4. Arquitectura backend

La arquitectura oficial del backend es:

```text
Feature-based Modular MVC
MVC modular organizado por feature/dominio
```

La carpeta principal es:

```text
server/src/modules
```

Cada modulo agrupa su propio MVC:

```text
server/src/modules/<feature>
  <feature>.routes.ts
  <feature>.controller.ts
  <feature>.service.ts
  <feature>.repository.ts
  <feature>.types.ts
  <feature>.validation.ts
```

Flujo de request:

```text
route -> controller -> service -> repository -> database/file
```

Regla:

```text
No reorganizar backend en carpetas globales controllers/services/repositories sin decision explicita.
```

## 5. Arquitectura frontend

Estructura actual:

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

El frontend ya tiene:

- login real conectado al backend,
- flujo 2FA en login,
- layout admin,
- layout cliente,
- sidebar,
- header,
- dashboard admin con datos reales,
- clientes reales,
- sedes reales,
- usuarios reales,
- agentes reales,
- pantallas detectadas reales,
- biblioteca multimedia real,
- ajustes/seguridad con 2FA,
- vistas mock pendientes para modulos futuros.

## 6. Estado actual del backend

El backend ya tiene:

- Express + TypeScript.
- Configuracion separada en `server/.env`.
- Knex.
- PostgreSQL.
- Migraciones.
- Health checks.
- Auth real.
- JWT.
- 2FA por correo.
- Usuarios reales.
- Clientes reales.
- Sedes reales.
- Devices/agentes reales.
- Pantallas detectadas por agentes.
- Upload/list/delete de media.
- Proteccion para no borrar media usada.
- Config read/write.
- SSE config stream.
- Static serving de `dist`.
- Endpoints publicos `/device/*`.
- Endpoints internos protegidos `/api/*`.
- Persistencia de devices, pantallas, heartbeats, eventos, contenido asignado y configuracion TV.

Rutas principales:

```text
/api/auth
/api/health
/api/config
/api/media
/api/clients
/api/locations
/api/users
/api/devices
/api/screens
/device
/uploads
```

## 7. Endpoints actuales importantes

Health:

```text
GET /api/health
GET /api/health/db
```

Auth:

```text
POST /api/auth/login
POST /api/auth/login/verify-otp
POST /api/auth/login/resend-otp
GET  /api/auth/me
POST /api/auth/logout
POST /api/auth/me/2fa/request-enable
POST /api/auth/me/2fa/confirm-enable
POST /api/auth/me/2fa/disable
```

Admin:

```text
GET    /api/clients
POST   /api/clients
GET    /api/clients/:clientId
PATCH  /api/clients/:clientId
GET    /api/clients/me

GET    /api/locations
POST   /api/locations
GET    /api/locations/:locationId
PATCH  /api/locations/:locationId

GET    /api/users
POST   /api/users
GET    /api/users/:userId
PATCH  /api/users/:userId
PATCH  /api/users/:userId/password

GET    /api/devices
POST   /api/devices/activate
GET    /api/devices/:deviceId
DELETE /api/devices/:deviceId
PATCH  /api/devices/:deviceId/details
PUT    /api/devices/:deviceId/screens/layout
PUT    /api/devices/:deviceId/screens/order
PATCH  /api/devices/:deviceId/screens/:screenId
PATCH  /api/devices/:deviceId/state
PUT    /api/devices/:deviceId/content
PUT    /api/devices/:deviceId/tv-config

GET    /api/screens
```

Config/player legacy:

```text
GET /api/config
POST /api/config
GET /api/config/stream
```

Media:

```text
GET    /api/media
POST   /api/media/upload
DELETE /api/media/:filename
GET    /uploads/*
```

Device Agent:

```text
POST /device/register
GET  /device/config?device_id=uuid
POST /device/capabilities
POST /device/status
```

Legacy/debug:

```text
POST /device/config
GET  /device/config/last
```

## 8. Estado actual del flujo Device Agent

Estados oficiales:

```text
provisioning -> identify_screens -> ready
```

No cambiar estos nombres sin confirmar con el equipo del Agent.

### provisioning

Significa:

```text
Device instalado, registrado o recuperado, pero pendiente de vinculacion/configuracion completa.
Agent muestra codigo de activacion/enrollment.
```

Endpoint:

```text
POST /device/register
```

Payload:

```json
{
  "device": {
    "device_id": "uuid-del-agent",
    "enrollment_code": "BEBI-P6DJ"
  }
}
```

Respuesta segura:

```json
{
  "state": "provisioning"
}
```

Nota: el endpoint registra/upsertea identidad. No devuelve layout, pantallas, cliente, sede ni configuracion completa.

### identify_screens

Significa:

```text
Device vinculado.
Agent debe detectar y reportar hardware.
```

Endpoint:

```text
POST /device/capabilities
```

Contrato actualizado:

```json
{
  "device_id": "d650a484-d18e-49a8-ba5c-c4d488a6cc06",
  "screens": [
    {
      "output": "HDMI-1",
      "resolution": "1920x1080",
      "x": 0,
      "y": 0
    },
    {
      "output": "HDMI-2",
      "resolution": "1920x1080",
      "x": 1920,
      "y": 0
    }
  ],
  "capture_devices": [
    {
      "id": "hdmi_capture_1",
      "device": "/dev/video0",
      "name": "uvcvideo"
    },
    {
      "id": "hdmi_capture_2",
      "device": "/dev/video1",
      "name": "uvcvideo"
    }
  ]
}
```

Reglas:

- `screens` representa pantallas/salidas HDMI.
- `capture_devices` representa capturadoras/entradas de video.
- No guardar capturadoras dentro de `device_screens`.
- No tratar `hdmi_capture_1` como pantalla.
- Puede haber X cantidad de pantallas.
- Puede haber X cantidad de capturadoras.
- No hardcodear `HDMI-1` ni `HDMI-2`.
- El Agent reenvia capabilities cuando conecta o desconecta una pantalla o capturadora.
- No borrar pantallas ni capturadoras automaticamente todavia.

### ready

Significa:

```text
Device tiene cliente, sede, pantallas y configuracion suficiente para reproducir.
```

El Agent consulta:

```text
GET /device/config?device_id=uuid-del-agent
```

Reglas actuales de consistencia:

- `ready` requiere cliente valido.
- `ready` requiere sede valida.
- `ready` requiere al menos una pantalla detectada.
- No se puede asignar contenido si el device no tiene pantallas.
- `getRuntimeConfig` debe responder de forma segura si detecta inconsistencia.

## 9. Modelos de negocio y modos

Modelos principales:

```text
menu_digital
tv_publicidad
```

Modos:

```text
menu_digital
  individual
  videowall

tv_publicidad
  tv_live
```

Regla:

```text
1 device/agent = 1 business_model + 1 mode
```

El modo pertenece al Agent, no a cada pantalla.

No permitir mezcla dentro del mismo Agent:

```text
HDMI-1 individual
HDMI-2 videowall
HDMI-3 tv_live
```

Si un local necesita mezcla simultanea, se debe evaluar usar mas de un Agent o definir una decision tecnica futura.

## 10. TV + publicidad

TV + publicidad usa capturadora como entrada y overlay como contenido superpuesto.

Reglas actuales del contrato:

- `tv_config.input_source` puede seguir usando `hdmi_capture_1`.
- `capture_devices` debe modelarse aparte en una fase posterior.
- `overlay.enabled = false` significa que no se muestra banner.
- El overlay puede ser imagen o video.
- `position` puede ser `bottom`, `top`, `left`, `right` o `L` segun pruebas actuales.
- `size` puede ser 20 o 25.
- `visibility` puede ser `permanent` o `timed`.
- Para banner animado se usan `visible_seconds` y `hidden_seconds`.

Regla confirmada para Forma L:

- El CMS solo configura visualmente la Forma L.
- El CMS envia `position: "L"` y `size.left_percent` / `size.bottom_percent`.
- El CMS envia la imagen original completa en `overlay.content.source`.
- El CMS no debe generar ni enviar `generated/l-overlays/...`.
- El Agent renderiza la imagen dentro de la zona L y deja libre el espacio restante para la capturadora.

Ejemplo runtime actual posible:

```json
{
  "state": "ready",
  "business_model": "tv_publicidad",
  "mode": "tv",
  "layout": {
    "type": "single",
    "input": {
      "source": "hdmi_capture_1",
      "width": 1280,
      "height": 720,
      "framerate": 30
    },
    "overlay": {
      "enabled": true,
      "position": "bottom",
      "content": {
        "type": "image",
        "source": "banner.png"
      },
      "size": {
        "height_percent": 25
      },
      "visibility": {
        "mode": "permanent"
      }
    }
  }
}
```

Nota: el modo interno puede ser `tv_live`, pero el runtime actual puede responder `mode: "tv"` por compatibilidad. No cambiar esto sin validar impacto con el Agent.

## 11. Monitoreo actual

El Agent puede mandar heartbeat:

```text
POST /device/status
```

Payload basico:

```json
{
  "device_id": "uuid-del-agent",
  "state": "ready",
  "mode": "tv_live",
  "agent_version": "0.1.0",
  "local_ip": "192.168.1.20"
}
```

El backend:

- inserta fila en `device_heartbeats`,
- actualiza `devices.last_seen_at`,
- actualiza `agent_version`,
- actualiza `local_ip`.

La UI calcula online/offline con `last_seen_at`.

Regla importante:

```text
No mezclar offline del Agent con pantalla desconectada o capturadora inactiva.
```

## 12. Pantallas y capturadoras

Pantallas:

- Son salidas finales: HDMI/TV/monitor.
- Se reportan en `screens`.
- Hoy se guardan en `device_screens`.
- Sirven para layouts y asignacion de contenido.

Capturadoras:

- Son entradas de video: `/dev/video0`, `/dev/video1`, etc.
- Se reportan en `capture_devices`.
- Sirven para TV + publicidad y alertas de disponibilidad de entrada.
- No deben guardarse dentro de `device_screens`.
- Deben modelarse en una tabla/modulo separado en fase posterior.

Pendiente:

- Implementar stale screens.
- Implementar stale capture_devices.
- Agregar campos como `is_detected`, `last_reported_at`, `missing_since`.
- Mostrar alertas en UI.
- No borrar fisicamente pantallas ni capturadoras.
- No borrar assignments automaticamente.

## 13. Base de datos actual

Base activa:

```text
PostgreSQL
```

El backend usa Knex.

Tablas actuales relevantes:

```text
users
auth_otp_challenges
clients
locations
screens
devices
device_screens
device_heartbeats
device_events
device_config_requests
device_content_assignments
device_tv_configs
```

Nota:

- `screens` existe, pero no es la fuente principal del modulo MVP de pantallas.
- El MVP usa `device_screens` como pantallas/salidas detectadas por Agent.
- Las capturadoras todavia no tienen modelo persistente propio.

## 14. Estado actual del frontend admin

Admin real conectado:

- Dashboard.
- Clientes.
- Sedes.
- Usuarios.
- Agentes.
- Pantallas.
- Contenido.
- Configuracion / Seguridad / 2FA.

Programacion e Incidencias:

- Siguen siendo mock o placeholder.
- Estan ocultos del sidebar admin MVP para no generar falsa expectativa.
- No se eliminaron rutas ni archivos.

## 15. Seguridad actual

Ya existe:

- Auth real.
- JWT.
- Password hashing con bcryptjs.
- 2FA por correo con Nodemailer.
- Separacion de `server/.env`.
- Proteccion de rutas internas.
- Roles `admin_unitek` y `usuario_cliente`.
- Media upload/delete restringido a `admin_unitek`.
- Bloqueo para no eliminar media usada en `device_content_assignments`.
- `/device/*` publico por contrato del Agent.

Pendiente para seguridad futura:

- Device token/API key para `/device/*`.
- Rate limiting.
- Auditoria avanzada.
- Cookies httpOnly o refresh tokens.
- Invalidacion de sesiones ante cambios sensibles.

## 16. Documentacion actual

Docs principales:

```text
docs/contexto-completo-avances-actuales.md
docs/contexto-actual-codex-2026-05-25.md
docs/device-agent-contract-current.md
docs/backend-architecture.md
docs/device-enrollment-state-machine.md
docs/cms-player-backend-design.md
docs/device-phase-1-implementation.md
```

ADRs clave:

```text
docs/ADR/0001-use-react-vite-typescript-spa.md
docs/ADR/0002-use-express-typescript-modular-mvc.md
docs/ADR/0003-use-env-based-database-configuration.md
docs/ADR/0004-local-first-before-server-deploy.md
docs/ADR/0005-keep-demo-data-and-real-backend-separated.md
docs/ADR/0006-serve-player-and-cms-from-one-app.md
docs/ADR/0007-add-device-config-validation-endpoint.md
docs/ADR/0008-device-enrollment-state-machine.md
docs/ADR/0009-feature-based-mvc-folder-naming.md
docs/ADR/0010-cms-player-integration-contract.md
docs/ADR/0011-device-mode-owned-by-agent.md
```

Regla documental:

```text
ADR = decision aceptada
proposal = idea pendiente de validacion
```

## 17. Comandos del proyecto

Instalar:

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

Simulador Agent:

```bash
npm run dev:simulator
```

Typecheck:

```bash
npm run typecheck
```

Build frontend:

```bash
npm run build
```

Build backend:

```bash
npm run build:server
```

Build completo:

```bash
npm run build:all
```

Servidor compilado:

```bash
npm run server
```

## 18. Reglas operativas importantes

No desplegar a servidor publico sin aprobacion explicita:

```text
72.60.138.218
```

No commitear:

```text
.env
server/.env
runtime_data
uploads
dist
server/dist
```

Reglas del Agent:

- No tocar `/device/*` sin decision explicita.
- No cambiar contrato publico del Agent sin coordinar.
- No hardcodear `HDMI-1` ni `HDMI-2`.
- No mezclar pantallas y capturadoras.
- No guardar capturadoras en `device_screens`.

## 19. Gaps actuales

Faltantes principales:

- Persistencia real de `capture_devices`.
- Stale screens.
- Stale capture devices.
- Alertas por capturadora inactiva.
- Device token/API key.
- Assets con checksum/cache manifest.
- Versionado de config.
- Programacion real.
- Incidencias reales.
- Portal cliente real completo.
- Multi-tenant y ownership granular de media.
- Auditoria avanzada.

## 20. Prioridades recomendadas

Orden recomendado:

```text
1. Mantener docs de contrato Agent actualizadas.
2. Implementar backend de capabilities dinamico para screens + capture_devices.
3. Modelar capture_devices separado de device_screens.
4. Implementar stale screens sin borrar fisicamente.
5. Implementar stale capture_devices sin borrar fisicamente.
6. Mostrar alertas operativas en Admin.
7. Fortalecer /device/* con token/API key.
8. Assets con checksum/version/cache manifest.
9. Programacion real.
10. Incidencias reales.
```

## 21. Estado real del proyecto hoy

El proyecto esta en:

```text
MVP tecnico funcional local avanzado
```

Ya existe:

- Auth real.
- 2FA por correo.
- PostgreSQL activo.
- Usuarios reales.
- Clientes reales.
- Sedes reales.
- Roles `admin_unitek` y `usuario_cliente`.
- Dashboard admin con datos reales.
- Agentes con datos reales.
- Pantallas detectadas reales.
- Contenido/media real.
- Proteccion de rutas internas.
- Proteccion para no borrar media usada.
- Reglas backend para evitar `ready` sin cliente/sede/pantallas.
- UX mejorada para `provisioning`, `identify_screens` y `ready`.

Todavia no es:

```text
produccion final
SaaS multi-tenant completo
contrato Agent versionado formalmente
monitoreo completo de hardware
programacion/incidencias reales
```

Resumen final:

```text
La base tecnica ya esta avanzada.
El siguiente salto importante es consolidar el contrato Agent:
capabilities dinamico, pantallas y capturadoras separadas, stale hardware seguro y alertas operativas.
```
