# CMS Player Backend Design

Este documento consolida el informe del desarrollador del agent/player y define una arquitectura backend recomendada para integrar CMS central con mini PCs locales.

## 1. Objetivo Del Sistema

Construir un CMS de carteleria digital donde:

- CMS central administra clientes, sedes, dispositivos, pantallas, layouts y contenido.
- Player/agent local corre en mini PC dentro de cada sede.
- Player descarga configuracion y assets.
- Player cachea contenido local.
- Player sigue reproduciendo si falla internet.
- Player soporta menu digital, videowall y TV en vivo con capturadora HDMI.

## 2. Arquitectura Recomendada

```text
CMS Frontend
  Admin Unitek / Cliente
        |
        v
Backend API
  Auth, Devices, Screens, Layouts, Assets, Playlists, Sync
        |
        v
PostgreSQL + Storage de archivos
        |
        v
Device Agent / Mini PC Linux
  polling, cache, reproduccion, HDMI, capturadora
        |
        v
Pantallas
```

La mini PC no usa el dashboard web. Solo consume API.

## 3. Arquitectura Backend

Mantener arquitectura actual:

```text
Feature-based Modular MVC
```

Estructura recomendada:

```text
server/src/
  config/
  database/
  routes/
  shared/
  modules/
    auth/
    clients/
    locations/
    devices/
    screens/
    layouts/
    assets/
    playlists/
    schedules/
    sync/
    health/
```

Cada modulo:

```text
<feature>.routes.ts
<feature>.controller.ts
<feature>.service.ts
<feature>.repository.ts
<feature>.types.ts
<feature>.validation.ts
```

## 4. Modelo De Datos Recomendado

### users

Usuarios del CMS.

```text
id
name
email
password_hash
role              admin | client
client_id         nullable
is_active
created_at
updated_at
```

### clients

Clientes administrados por Unitek.

```text
id
name
tax_id
status
created_at
updated_at
```

### locations

Sedes de clientes.

```text
id
client_id
name
address
timezone
status
created_at
updated_at
```

### devices

Mini PC/player instalado en sede.

```text
id
client_id
location_id
device_id              uuid enviado por agent
enrollment_code        codigo visible tipo BEBI-P6DJ
state                  provisioning | identify_screens | ready
business_model         menu_digital | tv_publicidad
mode                   individual | videowall | tv_live
agent_version
os_info
local_ip
last_seen_at
registered_at
activated_at
created_at
updated_at
```

Regla de negocio importante:

```text
1 device/agent solo puede tener 1 business_model y 1 mode activo.
```

El modo no se define por pantalla. Todas las pantallas conectadas a un mismo agent obedecen el mismo modo operativo del agent.

Ejemplos:

```text
Agent A
mode = individual
HDMI-1, HDMI-2 y HDMI-3 funcionan como pantallas individuales.
Cada pantalla puede tener contenido diferente.

Agent B
mode = videowall
HDMI-1, HDMI-2 y HDMI-3 forman una sola superficie visual.

Agent C
mode = tv_live
El agent reproduce captura/TV en vivo y aplica overlays si corresponde.
```

### device_screens

Pantallas detectadas por agent.

```text
id
device_id
output_name            HDMI-1, HDMI-2
resolution             1920x1080
width
height
x
y
is_confirmed
created_at
updated_at
```

### layouts

Distribucion confirmada desde CMS.

```text
id
device_id
name
mode                   individual | videowall | tv_live
version
status                 draft | published
created_at
updated_at
```

### layout_screens

Relacion layout -> pantalla -> zona/contenido.

```text
id
layout_id
screen_id
x
y
width
height
z_index
scene_type             image | video | playlist | capture | stream
source_ref             asset_id | playlist_id | capture-card-1 | /dev/video0
settings_json
```

### assets

Archivos multimedia.

```text
id
client_id
type                   image | video | audio | document
name
filename
mime_type
size
url
checksum
duration_seconds
status
created_at
updated_at
```

### playlists

Lista de contenido.

```text
id
client_id
name
status
created_at
updated_at
```

### playlist_items

Items de playlist.

```text
id
playlist_id
asset_id
order_index
duration_seconds
settings_json
```

### device_config_versions

Versiones publicadas para sincronizacion.

```text
id
device_id
version
config_json
checksum
published_at
created_at
```

### device_heartbeats

Ultimos estados del device.

```text
id
device_id
state
mode
is_online
agent_version
payload_json
created_at
```

### device_events

Logs/eventos importantes.

```text
id
device_id
event_type
severity
message
payload_json
created_at
```

## 5. Relaciones Principales

```text
client 1 -> N locations
client 1 -> N users
location 1 -> N devices
device 1 -> N device_screens
device 1 -> N layouts
layout 1 -> N layout_screens
client 1 -> N assets
client 1 -> N playlists
playlist 1 -> N playlist_items
device 1 -> N config_versions
device 1 -> N heartbeats/events
```

## 6. Endpoints REST Recomendados

### Device Agent

```text
POST /device/register
GET  /device/config?device_id=uuid
POST /device/capabilities
POST /device/status
POST /device/events
GET  /device/assets/:asset_id/download
```

### Admin CMS

```text
POST   /api/auth/login
GET    /api/me

GET    /api/clients
POST   /api/clients
GET    /api/clients/:id
PATCH  /api/clients/:id

GET    /api/locations
POST   /api/locations
PATCH  /api/locations/:id

GET    /api/devices
GET    /api/devices/:id
POST   /api/devices/activate
PATCH  /api/devices/:id/state

GET    /api/devices/:id/screens
PATCH  /api/devices/:id/screens/:screen_id

GET    /api/layouts
POST   /api/layouts
PATCH  /api/layouts/:id
POST   /api/layouts/:id/publish

GET    /api/assets
POST   /api/assets/upload
DELETE /api/assets/:id

GET    /api/playlists
POST   /api/playlists
PATCH  /api/playlists/:id
```

## 7. Flujo CMS ↔ Player

### Provisioning

```text
Agent -> POST /device/register
CMS guarda device_id + enrollment_code
CMS responde { state: "provisioning" }
Agent muestra codigo de activacion
Admin ingresa codigo en CMS
CMS vincula device con cliente/sede
CMS cambia state a identify_screens
```

### Identify Screens

```text
Agent consulta config
CMS responde { state: "identify_screens" }
Agent detecta HDMI/resolucion/x/y
Agent -> POST /device/capabilities
CMS guarda pantallas
Admin ajusta/confirma layout
CMS cambia state a ready
```

### Ready

```text
Agent consulta config
CMS responde { state: "ready", config_version, layout, assets }
Agent descarga assets faltantes
Agent verifica checksum
Agent guarda cache local
Agent reproduce
Agent manda heartbeat
```

Contrato actual acordado para `GET /device/config` en modo menu digital individual:

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "individual",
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

Reglas:

```text
layout.order
  Orden de pantallas que debe usar el agent.

layout.screens
  Objeto indexado por salida HDMI.

content.source
  Para image/video es el nombre del archivo.
  El agent ya sabe resolver ese source contra su configuracion/cache.

mode
  Para menu digital individual se responde "individual".
  "menu" fue compatibilidad antigua del runtime y ya no es el contrato vigente.
  No confundir business_model "menu_digital" con mode "individual".
```

## 8. Sistema De Layouts

Debe soportar tres escenarios:

Regla base:

```text
El modo se define a nivel de device/agent, no a nivel de pantalla.
```

Por lo tanto, un mismo agent no debe mezclar pantallas `individual`, `videowall` y `tv_live` al mismo tiempo.

### Menu Digital Individual

Cada HDMI muestra contenido diferente.

```text
HDMI-1 -> menu
HDMI-2 -> promociones
HDMI-3 -> video loop
```

Todas las pantallas del agent trabajan como pantallas independientes, aunque cada una pueda reproducir contenido distinto.

### Videowall

Varias pantallas forman una sola superficie.

```text
HDMI-1 + HDMI-2 + HDMI-3 = canvas grande
```

El contenido se asigna al canvas/videowall completo. Las pantallas actuan como partes de una misma composicion.

### TV Publicidad / Capturadora

Una fuente tipo `/dev/video0` se reproduce y encima se aplican banners/overlays.

```text
capture /dev/video0 + overlay banner.png
```

El contenido base es la captura/TV en vivo del agent. La configuracion se centra en fuente de captura y overlays, no en contenido independiente por pantalla.

### Forma L

Para overlays con `position = "L"`, el backend/CMS no debe procesar ni recortar la imagen.

El CMS entrega:

- `position: "L"`,
- `size.left_percent`,
- `size.bottom_percent`,
- `content.source` con el archivo original asignado.

El Agent se encarga de renderizar la imagen dentro de la zona L y mantener visible la capturadora en el espacio restante.

No usar assets derivados tipo:

```text
generated/l-overlays/...
```

Cada layout debe guardar:

- modo,
- pantallas,
- posiciones,
- resoluciones,
- escenas,
- overlays,
- assets,
- version.

## 9. Assets Y Cache

Backend debe entregar manifiesto:

```json
{
  "assets": [
    {
      "id": "asset-1",
      "type": "image",
      "url": "http://72.60.138.218:8080/uploads/banner.png",
      "checksum": "sha256...",
      "size": 102400
    }
  ]
}
```

Agent debe:

- descargar solo assets faltantes,
- validar checksum,
- guardar manifiesto local,
- usar cache si no hay internet,
- limpiar assets viejos con estrategia segura.

## 10. Offline

Si CMS no responde:

```text
usar ultima config valida
usar cache local
seguir reproduciendo
guardar eventos pendientes
reintentar con backoff progresivo
```

Si no existe config valida:

```text
mostrar pantalla provisioning/error local
seguir reintentando
```

## 11. Heartbeats

Endpoint:

```text
POST /device/status
```

Payload:

```json
{
  "device_id": "uuid",
  "state": "ready",
  "mode": "tv_live",
  "agent_version": "0.1.0",
  "local_ip": "192.168.1.50"
}
```

Regla:

- heartbeat cada 30-60 segundos,
- CMS marca offline si no recibe heartbeat en cierto tiempo,
- recomendado: offline despues de 2-3 intervalos perdidos.

## 12. Versiones Y Sincronizacion

Cada configuracion publicada debe tener:

```text
config_version
checksum
published_at
```

Agent compara:

```text
version local vs version CMS
```

Si hay version nueva:

```text
descarga manifiesto
descarga assets faltantes
valida checksum
activa config nueva
```

## 13. Seguridad Recomendada

Faltante por definir, pero recomendado:

```text
device_token
api_key por device
enrollment_code con expiracion
rate limit en endpoints device
logs de intentos
revocacion de device
HTTPS obligatorio en produccion
```

Flujo seguro futuro:

```text
POST /device/register -> provisioning
Admin activa codigo
CMS emite device_token
Agent usa Authorization: Bearer <device_token>
```

## 14. Tecnologias Recomendadas

Backend actual recomendado:

```text
Node.js
Express
TypeScript
PostgreSQL
Knex
Multer/storage local por ahora
```

Mas adelante:

```text
Redis para colas/cache si escala
S3/R2/MinIO para assets
BullMQ para procesamiento multimedia
Nginx + HTTPS
Docker para deploy ordenado
```

## 15. Pendientes No Definidos

No asumir todavia:

- token/API key final del player,
- JSON final completo de `ready`,
- estructura oficial de assets,
- algoritmo final de checksums,
- errores oficiales,
- expiracion de enrollment_code,
- formatos multimedia soportados,
- sistema operativo final,
- engine multimedia final,
- estrategia exacta de sync avanzada.

## 15.1. Contrato De Modo Por Agent

La configuracion final debe respetar:

```text
device.mode = individual | videowall | tv_live
```

Y cada `mode` define que tipo de configuracion se permite:

```text
individual
  Permite contenido independiente por pantalla.

videowall
  Permite una composicion/canvas global sobre todas las pantallas del agent.

tv_live
  Permite configuracion de captura y overlays.
```

No construir flujos donde una pantalla del mismo agent tenga modo individual y otra tenga modo videowall o tv_live. Si una sede necesita comportamientos mixtos al mismo tiempo, debe evaluarse usar mas de un agent o definir una regla tecnica nueva con el desarrollador del player.

## 16. Orden De Desarrollo Recomendado

```text
1. Tabla devices real                          HECHO
2. Persistir device_id + enrollment_code       HECHO
3. Endpoint register real                      HECHO
4. Vista CMS para activar enrollment_code      PENDIENTE
5. State identify_screens                      HECHO backend
6. Endpoint capabilities                       HECHO
7. Vista layout pantallas                      PENDIENTE
8. State ready                                 HECHO backend
9. Config JSON ready minimo                    HECHO
10. Assets con checksum
11. Heartbeat/status
12. Auth CMS real
13. Seguridad device token
```

Detalles de Fase 1 implementada:

```text
docs/device-phase-1-implementation.md
```

## 17. Decision Importante

El backend no debe controlar hardware directamente.

El backend debe entregar:

```text
estado
configuracion
assets
layouts
versiones
reglas
```

El agent local debe ejecutar:

```text
deteccion HDMI
captura
cache
reproduccion
overlays
offline
```
