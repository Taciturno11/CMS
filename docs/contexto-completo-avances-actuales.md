# Contexto Completo Y Avances Actuales Del Proyecto

Fecha de referencia: 2026-05-23

## 1. Resumen Ejecutivo

Este proyecto es un CMS de carteleria digital para Unitek.

El objetivo es administrar desde una plataforma central:

- clientes,
- sedes,
- agentes/devices,
- pantallas,
- contenido multimedia,
- layouts,
- programacion,
- monitoreo operativo.

El sistema esta pensado para restaurantes y locales comerciales con pantallas fisicas.

La arquitectura general separa dos mundos:

```text
CMS Unitek
  Frontend web + backend API + base de datos.
  Define clientes, sedes, pantallas, contenido, layouts y reglas.

Device Agent
  Software local en mini PC/Linux.
  Corre en el local del cliente.
  Detecta HDMI, descarga configuracion, cachea contenido y reproduce.
```

Idea principal:

```text
CMS = cerebro central
Agent = reproductor inteligente local
Pantallas = salida HDMI final
```

El CMS no controla directamente hardware HDMI. El backend entrega estado, configuracion y archivos. El agent interpreta y ejecuta.

## 2. Producto Y Usuarios

El producto tiene tres experiencias principales:

```text
Admin Unitek
  Panel interno para operar todo el sistema.

Portal Cliente
  Vista para que cada cliente administre sus sedes, pantallas, contenido y soporte.

Player / Device Agent
  Salida de reproduccion o integracion con mini PC local.
```

Rutas frontend principales:

```text
/admin/*
/client/*
/player
```

Credenciales demo actuales:

```text
admin / admin
cliente / cliente
```

Estas credenciales son temporales. La autenticacion real en backend todavia esta pendiente.

## 3. Stack Tecnico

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
PostgreSQL local configurado en .env
SQLite y MySQL soportados por configuracion
Multer para uploads
```

Persistencia actual configurada:

```text
DATABASE_CLIENT=postgres
DATABASE_URL=postgres://postgres:12345@localhost:5432/unitek_signage
```

Persistencia local auxiliar:

```text
runtime_data/signage-config.json
uploads/
```

SQLite sigue soportado por el backend y aparece en `.env.example` como opcion simple de desarrollo, pero no es la base activa en el `.env` actual.

## 4. Arquitectura Backend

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
```

Flujo de request:

```text
route -> controller -> service -> repository -> database/file
```

Importante:

```text
No reorganizar backend en carpetas globales controllers/services/repositories
sin decision explicita.
```

## 5. Arquitectura Frontend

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

- login demo,
- layout admin,
- layout cliente,
- sidebar,
- header,
- dashboard admin,
- paginas admin,
- paginas cliente,
- player view,
- vista de agentes/devices,
- vista de gestion de contenido por device,
- perfil visual de usuario,
- mock data para flujos no migrados a backend.

## 6. Estado Actual Del Backend

El backend ya tiene:

- Express + TypeScript.
- Configuracion por `.env`.
- Knex.
- PostgreSQL local segun `.env`.
- Migraciones iniciales.
- Health checks.
- Upload/list/delete de media.
- Config read/write.
- SSE config stream.
- Static serving de `dist`.
- Endpoints publicos `/device`.
- Endpoints admin `/api/devices`.
- Persistencia de devices, pantallas, heartbeats, eventos, contenido asignado y configuracion TV.

Rutas montadas:

```text
/api/health
/api/config
/api/media
/api/devices
/device
/uploads
```

## 7. Endpoints Actuales Importantes

Health:

```text
GET /api/health
GET /api/health/db
```

Config/player legacy:

```text
GET /api/config
POST /api/config
GET /api/config/stream
```

Media:

```text
GET /api/media
POST /api/media/upload
DELETE /api/media/:filename
GET /uploads/*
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

Admin devices:

```text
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
```

## 8. Estado Actual Del Flujo Device Agent

Estados oficiales:

```text
provisioning -> identify_screens -> ready
```

No cambiar estos nombres sin confirmar con el desarrollador del agent.

### provisioning

Significa:

```text
Device no vinculado todavia.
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

Respuesta actual:

```json
{
  "state": "provisioning"
}
```

### identify_screens

Significa:

```text
Device ya vinculado.
Agent debe detectar pantallas HDMI.
```

Endpoint:

```text
POST /device/capabilities
```

Payload:

```json
{
  "device_id": "uuid-del-agent",
  "screens": [
    {
      "output": "HDMI-1",
      "resolution": "1920x1080",
      "x": 0,
      "y": 0
    }
  ]
}
```

### ready

Significa:

```text
Device tiene pantallas/layout/contenido suficiente para reproducir.
```

El agent consulta:

```text
GET /device/config?device_id=uuid-del-agent
```

El backend devuelve una configuracion segun modelo de negocio y modo.

## 9. Modelos De Negocio Actuales

Modelos principales:

```text
menu_digital
tv_publicidad
```

Modos internos recomendados:

```text
menu_digital
  individual
  videowall

tv_publicidad
  tv_live
```

Regla importante:

```text
1 device/agent = 1 business_model + 1 mode
```

El modo pertenece al agent, no a cada pantalla.

No permitir:

```text
HDMI-1 individual
HDMI-2 videowall
HDMI-3 tv_live
```

Si un local necesita mezcla de comportamientos al mismo tiempo, se debe evaluar usar mas de un agent o crear una nueva decision tecnica.

## 10. JSON Runtime Actual Para Agent

### Menu digital individual

Nota:

```text
CMS puede guardar mode interno individual.
Por compatibilidad actual, el JSON runtime puede responder mode: "menu".
```

Ejemplo:

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "menu",
  "layout": {
    "order": ["HDMI-1", "HDMI-2"],
    "screens": {
      "HDMI-1": {
        "rotation": 0,
        "position": null,
        "relative_to": null,
        "content": {
          "type": "image",
          "source": "menu.png"
        }
      },
      "HDMI-2": {
        "rotation": 0,
        "position": "right",
        "relative_to": "HDMI-1",
        "content": {
          "type": "video",
          "source": "promo.mp4"
        }
      }
    }
  }
}
```

### Menu digital videowall

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "videowall",
  "layout": {
    "wall": {
      "grid": {
        "cols": 2,
        "rows": 1
      },
      "order": ["HDMI-1", "HDMI-2"],
      "screens": ["HDMI-1", "HDMI-2"]
    },
    "content": {
      "type": "video",
      "source": "videowall.mp4"
    }
  }
}
```

### TV + publicidad

Nota:

```text
CMS puede guardar mode interno tv_live.
Por compatibilidad actual, el JSON runtime puede responder mode: "tv".
```

Ejemplo:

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

## 11. Monitoreo Actual

El agent puede mandar heartbeat:

```text
POST /device/status
```

Payload basico:

```json
{
  "device_id": "uuid-del-agent",
  "state": "ready",
  "mode": "menu",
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

Regla actual UI:

```text
online si last_seen_at es menor a 2 minutos
offline si supera ese umbral
```

## 12. Display/HDMI En Vivo

Estado actual:

```text
El CMS sabe que pantallas fueron detectadas por /device/capabilities.
El CMS todavia no sabe en vivo si cada HDMI sigue conectado.
```

Existe una propuesta separada:

```text
docs/proposals/0001-device-heartbeat-display-availability.md
```

Idea propuesta:

```text
Extender POST /device/status para incluir screens[].connected.
```

Ejemplo propuesto:

```json
{
  "device_id": "uuid-del-agent",
  "state": "ready",
  "mode": "menu",
  "agent_version": "0.1.0",
  "local_ip": "192.168.1.20",
  "screens": [
    {
      "output": "HDMI-1",
      "connected": true,
      "resolution": "1920x1080",
      "width": 1920,
      "height": 1080
    },
    {
      "output": "HDMI-2",
      "connected": false,
      "resolution": null,
      "width": null,
      "height": null
    }
  ]
}
```

Importante:

```text
Esto es propuesta, no decision aceptada todavia.
Debe validarse con el desarrollador del Device Agent.
```

## 13. Base De Datos Actual

La base activa segun `.env` actual es PostgreSQL local:

```text
DATABASE_CLIENT=postgres
DATABASE_URL=postgres://postgres:12345@localhost:5432/unitek_signage
```

El backend usa Knex y tambien soporta:

```text
sqlite
postgres
mysql
```

SQLite existe como opcion de desarrollo y puede existir el archivo `runtime_data/cms.sqlite`, pero no debe describirse como la base activa si el `.env` esta en PostgreSQL.

Migraciones actuales incluyen tablas base:

```text
users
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

Aunque existe tabla `users`, la autenticacion real todavia no esta implementada.

## 14. Avances Frontend Recientes

Avances actuales:

- Header con avatar de usuario.
- Dropdown de usuario en esquina superior derecha.
- Acciones:
  - Ver perfil.
  - Cerrar sesion.
- Perfil visual para admin y cliente.
- Rutas:
  - `/admin/profile`
  - `/client/profile`
- Perfil centrado con avatar principal al centro.

Estado actual del perfil:

```text
Visual/demo.
No conectado todavia a usuarios reales del backend.
```

## 15. Gestion De Usuarios Y Roles

Decision recomendada para futuro:

```text
Cliente = empresa/cuenta comercial.
Usuario = persona que inicia sesion.
Rol = permisos del usuario.
```

El rol pertenece al usuario, no al cliente.

Ejemplo:

```text
Cliente: Pollos Norte
Usuario: gerente@pollosnorte.com
Rol: client_admin
```

Modulo recomendado:

```text
Usuarios del sistema
```

No mezclar toda la gestion de usuarios dentro de `Clientes`.

Clientes deberia manejar:

- datos comerciales,
- sedes,
- agentes,
- pantallas,
- estado operativo,
- usuarios asociados como vista/pestana relacionada.

Usuarios del sistema deberia manejar:

- crear usuario,
- asignar rol,
- asignar cliente si aplica,
- asignar sedes permitidas si aplica,
- activar/desactivar,
- resetear contrasena,
- permisos por modulo/vista.

Roles base recomendados:

```text
unitek_admin
  ve y administra todo.

unitek_support
  soporte operativo, agentes e incidencias.

client_admin
  administra su cliente, sedes, pantallas, contenido y programacion.

client_viewer
  solo lectura dentro de su cliente.
```

Permisos por modulo sugeridos:

```text
dashboard
usuarios
clientes
sedes
pantallas
agentes
contenido
programacion
incidencias
configuracion
```

Flujo recomendado:

```text
1. Admin crea cliente.
2. Admin crea usuario en Usuarios del sistema.
3. Selecciona tipo usuario cliente.
4. Asigna client_id.
5. Asigna rol, por ejemplo client_admin.
6. Opcional: limita sedes permitidas.
```

Tambien puede existir en detalle de cliente:

```text
Usuarios asociados -> Crear usuario para este cliente
```

Ese boton solo prellena el cliente. La gestion real sigue perteneciendo al modulo usuarios.

## 16. Documentacion Actual

Docs principales y recomendados:

```text
docs/project-overview.md
docs/backend-architecture.md
docs/device-enrollment-state-machine.md
docs/cms-player-backend-design.md
docs/device-phase-1-implementation.md
docs/contexto-completo-avances-actuales.md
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

Propuestas:

```text
docs/proposals/README.md
docs/proposals/0001-device-heartbeat-display-availability.md
```

Regla documental:

```text
ADR = decision aceptada
proposal = idea pendiente de validacion
```

Docs antiguos o de menor prioridad:

```text
docs/project-documentation.md
docs/device-test-guide.md
docs/device-flow-explanation.md
docs/PROJECT_CONTEXT_DIGITAL_SIGNAGE.md
docs/frontend-redesign-refactor.md
```

Pueden tener informacion historica, endpoints antiguos o encoding roto. Usarlos con cuidado.

## 17. Comandos Del Proyecto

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

Simulador agent:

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

## 18. Reglas Operativas Importantes

No desplegar a servidor publico sin aprobacion explicita:

```text
72.60.138.218
```

No commitear:

```text
.env
runtime_data
uploads
dist
server/dist
```

Trabajo actual:

```text
local first
validar local
deploy solo si el usuario lo pide
```

## 19. Gaps Actuales

Faltantes principales:

- Auth real backend.
- Login real contra API.
- Password hashing.
- Sesiones/JWT/refresh token.
- Usuarios del sistema real.
- Roles y permisos reales.
- CRUD real de clientes.
- CRUD real de sedes.
- CRUD real de pantallas/agentes fuera de la fase device inicial.
- Reemplazar mocks por API gradualmente.
- Seguridad para Device Agent.
- Token/API key por device.
- Assets con checksum/cache manifest.
- Versionado de config.
- Publicacion real de contenido.
- Auditoria y logs de acciones de usuario.

## 20. Prioridades Recomendadas

Orden recomendado:

```text
1. Limpiar y mantener esta documentacion actualizada.
2. Definir contrato final con Device Agent.
3. Implementar auth real.
4. Implementar Usuarios del sistema.
5. Implementar roles/permisos base.
6. CRUD real de clientes y sedes.
7. Relacion usuarios -> cliente -> sedes.
8. Reemplazar mocks por API modulo por modulo.
9. Fortalecer devices con token/API key.
10. Assets con checksum/version/cache manifest.
11. Monitoreo avanzado de agents/displays.
```

Para usuarios y permisos, no sobrecomplicar el MVP:

```text
roles fijos iniciales
permisos por modulo
client_id para limitar usuarios cliente
location_ids opcional para segunda etapa
```

## 21. Estado Real Del Proyecto Hoy

El proyecto esta en:

```text
MVP tecnico funcional local
```

Ya existe:

- UI admin/cliente razonablemente avanzada.
- Backend modular funcionando.
- PostgreSQL local con Knex.
- Upload media.
- Config/player.
- Registro real de devices.
- Activacion por enrollment code.
- Pantallas detectadas.
- Heartbeat basico.
- Estados provisioning/identify_screens/ready.
- Gestion basica de contenido por device.
- Configuracion TV + publicidad basica.
- Perfil visual de usuario.
- Documentacion de arquitectura y device flow.

Todavia no es:

```text
SaaS multi-tenant completo
produccion segura
auth real
permisos reales
CRUD completo conectado a DB
```

Resumen final:

```text
La base tecnica ya esta.
El siguiente salto importante es convertir demo/local en sistema real:
auth, usuarios, roles, clientes/sedes reales y contrato final del agent.
```
