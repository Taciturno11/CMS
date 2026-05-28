# Device Enrollment State Machine

Esta documentacion captura el ultimo acuerdo conversado con el programador del agente local. Es el documento principal para entender como debe funcionar el registro de una mini PC/device contra el CMS.

## 1. Contexto

El proyecto tiene dos partes:

```text
CMS Unitek
  Lo desarrolla Martin.
  Administra clientes, sedes, pantallas, contenido, layouts y configuracion.

Device Agent
  Lo desarrolla el otro programador.
  Corre en una mini PC/Linux dentro del local.
  Se conecta por HDMI/capturadora/pantallas.
  Consume endpoints del CMS.
```

La mini PC no debe entrar al dashboard web del CMS. Solo debe comunicarse con el backend por API.

## 2. Objetivo Del Flujo

El objetivo es que una mini PC nueva pueda:

1. Encender.
2. Identificarse ante el CMS.
3. Mostrar un codigo de activacion.
4. Ser registrada desde el CMS por un admin.
5. Reportar cuantas pantallas tiene conectadas.
6. Esperar que el admin confirme layout/distribucion.
7. Pasar a estado listo.
8. Descargar configuracion/contenido.
9. Reproducir localmente y funcionar offline con cache.

## 3. Estados Definidos Por El Programador Del Agent

El programador del agent esta trabajando con 3 estados principales:

```text
provisioning
identify_screens
ready
```

Estos estados deben ser entendidos por ambos lados: CMS y Device Agent.

## 4. Estado `provisioning`

Significa:

```text
El device todavia no esta vinculado a una sede/player en el CMS.
Debe mostrar un codigo para enrolarse.
```

En este estado, el agent muestra una pantalla similar a:

```text
ACTIVACION DE DISPOSITIVO

BEBI-P6DJ

Ir a: unitek.pe/registrar
```

Ese codigo es el `enrollment_code`.

### Responsabilidad Del Device Agent

El agent debe:

- generar o recibir un `device_id`,
- llamar al CMS,
- recibir estado `provisioning`,
- mostrar el `enrollment_code` en pantalla,
- seguir consultando hasta que el CMS cambie su estado.

### Responsabilidad Del CMS

El CMS debe:

- recibir el `device_id`,
- crear/guardar un registro del device en BD,
- generar o guardar el `enrollment_code`,
- responder estado `provisioning`,
- mostrar al admin una forma de ingresar ese codigo y asociarlo a cliente/sede/player.

### Respuesta Minima Actual

Actualmente el endpoint responde:

```json
{
  "state": "provisioning"
}
```

### Respuesta Recomendada Para Siguiente Paso

Para alinear con la pantalla del agent, el CMS deberia responder:

```json
{
  "state": "provisioning",
  "enrollment_code": "BEBI-P6DJ"
}
```

## 5. Estado `identify_screens`

Significa:

```text
El device ya fue registrado en el CMS.
Ahora el agent debe identificar cuantas pantallas tiene conectadas.
```

Este estado ocurre despues de que un admin toma el codigo de activacion y lo registra en el CMS.

### Responsabilidad Del Device Agent

El agent debe:

- detectar salidas conectadas,
- detectar resolucion,
- detectar nombre de salida si es posible,
- enviar esa informacion al CMS.

Ejemplo:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
  "screens": [
    {
      "output": "HDMI-1",
      "width": 1920,
      "height": 1080,
      "position_x": 0,
      "position_y": 0
    },
    {
      "output": "HDMI-2",
      "width": 1920,
      "height": 1080,
      "position_x": 1920,
      "position_y": 0
    }
  ]
}
```

### Responsabilidad Del CMS

El CMS debe:

- recibir informacion de pantallas,
- guardarla en BD,
- mostrar al admin una pizarra/layout,
- permitir ajustar distribucion,
- confirmar la distribucion final.

## 6. Estado `ready`

Significa:

```text
El device ya esta registrado.
Las pantallas ya fueron identificadas.
El layout fue confirmado.
El device ya puede reproducir contenido.
```

### Responsabilidad Del Device Agent

El agent debe:

- pedir configuracion final,
- descargar archivos,
- guardar cache local,
- reproducir por cada pantalla,
- reportar heartbeat/status,
- seguir funcionando con cache si internet cae.

### Responsabilidad Del CMS

El CMS debe entregar:

- pantallas asignadas,
- layout confirmado,
- contenido por pantalla,
- playlists,
- fuentes externas/capturadoras si aplica,
- overlays,
- horarios,
- URLs de media,
- version/checksum de archivos.

Ejemplo futuro:

```json
{
  "state": "ready",
  "config_version": 12,
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
  "screens": [
    {
      "screen_id": "tv-menu",
      "output": "HDMI-1",
      "scene": {
        "type": "image",
        "url": "http://72.60.138.218:8080/uploads/menu.png"
      }
    },
    {
      "screen_id": "tv-partido",
      "output": "HDMI-2",
      "scene": {
        "type": "capture",
        "source": "capture-card-1",
        "overlays": [
          {
            "type": "image",
            "url": "http://72.60.138.218:8080/uploads/banner.png",
            "x": 1400,
            "y": 40,
            "width": 420,
            "height": 120
          }
        ]
      }
    }
  ]
}
```

## 7. Diagrama De Estados

```text
┌────────────────────┐
│ Mini PC arranca    │
└─────────┬──────────┘
          │
          │ POST /device/register
          ▼
┌────────────────────┐
│ provisioning       │
│ muestra codigo     │
│ BEBI-P6DJ          │
└─────────┬──────────┘
          │
          │ Admin registra codigo en CMS
          ▼
┌────────────────────┐
│ identify_screens   │
│ agent detecta TVs  │
│ envia pantallas    │
└─────────┬──────────┘
          │
          │ Admin confirma layout
          ▼
┌────────────────────┐
│ ready              │
│ reproduce contenido│
│ cache offline      │
└────────────────────┘
```

## 8. Flujo Detallado Entre CMS Y Agent

```text
1. Agent inicia
2. Agent lee o genera device_id
3. Agent llama POST /device/register
4. CMS guarda device_id
5. CMS genera/retorna enrollment_code
6. Agent recibe state provisioning
7. Agent muestra codigo en pantalla
8. Admin abre CMS e ingresa codigo
9. CMS vincula codigo con cliente/sede/player
10. CMS cambia state a identify_screens
11. Agent consulta estado y recibe identify_screens
12. Agent detecta pantallas conectadas
13. Agent envia pantallas al CMS
14. CMS muestra layout editable
15. Admin confirma layout
16. CMS cambia state a ready
17. Agent recibe ready + configuracion
18. Agent descarga media
19. Agent reproduce localmente
20. Agent manda heartbeat
```

## 9. Endpoints Necesarios

### Ya Existe

```text
POST /device/register
```

Estado actual:

- recibe `device.device_id`,
- recibe `device.enrollment_code`,
- guarda el request,
- responde `{ "state": "provisioning" }`.

### Recomendados Para Siguiente Iteracion

```text
POST /device/register
```

Registrar o refrescar device. Debe responder estado actual.

```text
GET /device/status/:device_id
```

Agent consulta su estado actual.

```text
POST /device/screens
```

Agent envia pantallas detectadas.

```text
GET /device/config/:device_id
```

Agent descarga configuracion cuando esta `ready`.

```text
POST /device/heartbeat
```

Agent reporta que sigue online.

```text
POST /admin/devices/activate
```

Admin ingresa `enrollment_code` y vincula device a cliente/sede/player.

## 10. Base De Datos Recomendada

Tabla `devices`:

```text
id
device_id
enrollment_code
state
client_id
location_id
player_id
last_seen_at
created_at
updated_at
```

Tabla `device_screens`:

```text
id
device_id
output_name
width
height
position_x
position_y
is_confirmed
created_at
updated_at
```

Tabla `device_events`:

```text
id
device_id
event_type
payload_json
created_at
```

Tabla `device_config_requests` ya existe como tabla de prueba/log.

## 11. Reglas Importantes

### El `enrollment_code` Debe Guardarse En BD

El programador del agent pidio explicitamente:

```text
La informacion que manda se debe guardar en BD con el enrollment_code.
```

Esto es clave porque el codigo que aparece en pantalla debe poder usarse luego en el CMS.

### El `state` Debe Ser Contrato Estable

Los estados acordados son:

```text
provisioning
identify_screens
ready
```

No cambiar nombres sin coordinar con el programador del agent.

### La Respuesta `provisioning` No Es Configuracion Final

Cuando el agent recibe:

```json
{
  "state": "provisioning"
}
```

no debe intentar reproducir contenido todavia. Solo debe mostrar codigo de activacion.

### `ready` Si Debe Traer Configuracion Reproducible

Cuando el state sea:

```text
ready
```

ahi si debe venir configuracion completa o endpoint para descargarla.

Formato actual acordado con el desarrollador del agent para menu digital individual:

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

`source` es el nombre del archivo para `image` o `video`. El agent resuelve internamente como descargarlo o encontrarlo en cache.

Nota: `mode: "menu"` fue compatibilidad antigua. El contrato actual confirmado con el Agent usa `mode: "individual"` para `business_model: "menu_digital"`.

### El Modo Es Del Agent, No De Cada Pantalla

Regla acordada:

```text
1 agent/device = 1 business_model + 1 mode operativo.
```

Las pantallas conectadas al mismo agent no pueden mezclar modos. El modo aplica a todo el agent.

Ejemplos:

```text
mode = individual
  Todas las pantallas son individuales.
  Cada HDMI puede tener contenido distinto.

mode = videowall
  Todas las pantallas forman una sola superficie/canvas.

mode = tv_live
  El agent trabaja como TV/captura en vivo con overlays.
```

No se debe modelar:

```text
HDMI-1 individual
HDMI-2 videowall
HDMI-3 tv_live
```

Si una sede necesita esa mezcla, se debe evaluar usar otro agent o definir una regla nueva con el equipo tecnico.

## 12. Relacion Con Offline Cache

El flujo de estados ayuda a preparar el device. Una vez que esta `ready`, el agent debe:

```text
descargar configuracion
descargar media
guardar cache local
reproducir desde cache
seguir mostrando contenido si cae internet
```

Si internet falla antes de llegar a `ready`, el device no tiene suficiente configuracion para reproducir.

Si internet falla despues de llegar a `ready` y descargar archivos, debe seguir funcionando.

## 13. Ejemplo Con La Foto Compartida

La foto muestra:

```text
ACTIVACION DE DISPOSITIVO
BEBI-P6DJ
Ir a: unitek.pe/registrar
```

Interpretacion:

```text
El agent ya esta en provisioning.
El codigo de enrolamiento visible es BEBI-P6DJ.
El admin debe ingresar ese codigo en CMS.
Luego CMS debe avanzar el device a identify_screens.
```

## 14. Estado Actual Del Proyecto

Actualmente existe:

```text
POST http://72.60.138.218:8080/device/register
```

Responde:

```json
{
  "state": "provisioning"
}
```

Tambien existe Fase 1 backend:

```text
POST /device/register
GET /device/config?device_id=uuid
POST /device/capabilities
POST /device/status
GET /api/devices
POST /api/devices/activate
PATCH /api/devices/:deviceId/state
```

Detalle:

```text
docs/device-phase-1-implementation.md
```

Pendiente inmediato:

```text
1. Crear vista CMS para ingresar codigo.
2. Responder enrollment_code en provisioning si el agent lo necesita desde CMS.
3. Mostrar pantallas detectadas.
4. Confirmar layout.
5. Config ready real con assets/playlists.
6. Seguridad device token/API key.
```

## 15. Resumen Corto

```text
provisioning
  device no registrado
  muestra codigo

identify_screens
  device registrado
  detecta pantallas

ready
  layout confirmado
  reproduce contenido
```

Este documento debe considerarse la fuente principal para futuras tareas relacionadas al Device Agent.
