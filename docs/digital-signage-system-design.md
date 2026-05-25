# Diseno Del Sistema Digital Signage

Esta documentacion explica el sistema completo que se quiere construir: CMS, servidor, base de datos, computadora local, cache offline, capturadora de video, overlays y multiples pantallas.

## 1. Idea Principal

El CMS no va conectado directo a las TVs.

El CMS administra contenido y configuracion. La computadora local del restaurante ejecuta esa configuracion y manda la senal por HDMI a las pantallas.

```text
┌──────────────────────────┐
│ CMS Web                  │
│ Martin / Admin / Cliente │
│ Configura contenido      │
└────────────┬─────────────┘
             │
             │ API HTTP
             ▼
┌──────────────────────────┐
│ Servidor CMS             │
│ Backend + PostgreSQL     │
│ Archivos multimedia      │
└────────────┬─────────────┘
             │
             │ Internet
             ▼
┌──────────────────────────┐
│ Computadora Local        │
│ Device Agent Linux       │
│ Descarga y reproduce     │
└────────────┬─────────────┘
             │ HDMI / salidas de video
             ▼
┌──────────────────────────┐
│ TVs / Monitores          │
│ Cliente final ve contenido│
└──────────────────────────┘
```

## 2. Responsabilidad De Cada Parte

### CMS Web

Lo usa Martin, Unitek o el cliente.

Sirve para:

- crear clientes,
- crear sedes,
- crear pantallas,
- subir imagenes/videos,
- definir menus,
- definir playlists,
- definir overlays,
- definir horarios,
- ver estado de devices.

### Backend CMS

Es el servidor central.

Sirve para:

- guardar datos en PostgreSQL,
- recibir archivos,
- entregar configuracion a los devices,
- entregar URLs de descarga,
- validar devices,
- recibir heartbeat/status,
- registrar errores.

### Computadora Local / Device Agent

La maneja tu companero.

Sirve para:

- registrarse contra CMS,
- pedir configuracion,
- descargar archivos,
- guardar cache local,
- reproducir contenido,
- capturar senal externa si existe,
- aplicar overlays,
- mandar HDMI a las TVs,
- seguir funcionando si se cae internet.

### TVs / Monitores

No necesariamente se conectan al CMS.

Reciben senal HDMI desde la computadora local.

## 3. Por Que Usar Computadora Local

La razon principal:

```text
Si internet falla, las pantallas no deben quedar en blanco.
```

Con enlace web directo:

```text
TV abre web -> depende de internet todo el tiempo
```

Con computadora local:

```text
Device descarga contenido -> guarda local -> reproduce aunque internet falle
```

## 4. Flujo Online

Cuando hay internet:

```text
┌───────────────┐
│ CMS Backend   │
│ config v10    │
└───────┬───────┘
        │
        │ 1. Device pregunta si hay cambios
        ▼
┌───────────────┐
│ Device Local  │
│ version v9    │
└───────┬───────┘
        │
        │ 2. CMS responde config v10
        ▼
┌───────────────┐
│ Device Local  │
│ descarga      │
│ imagen/video  │
└───────┬───────┘
        │
        │ 3. guarda cache local
        ▼
┌───────────────┐
│ Device Local  │
│ reproduce     │
│ desde disco   │
└───────┬───────┘
        │
        │ 4. HDMI
        ▼
┌───────────────┐
│ TVs           │
└───────────────┘
```

## 5. Flujo Offline

Si se cae internet:

```text
┌───────────────┐
│ CMS Backend   │
│ no accesible  │
└───────x───────┘

┌───────────────┐
│ Device Local  │
│ usa ultima    │
│ config valida │
└───────┬───────┘
        │
        │ reproduce archivos ya descargados
        ▼
┌───────────────┐
│ TVs siguen    │
│ funcionando   │
└───────────────┘
```

Condicion importante:

```text
El contenido debe haberse descargado antes de que falle internet.
```

Si una campana nueva se crea cuando no hay internet, el device no la vera hasta que vuelva conexion.

## 6. Cache Local

El device debe guardar localmente:

```text
/local-cache
  config.json
  media/
    menu-dia.png
    promo-loop.mp4
    banner-publicidad.png
```

La configuracion local guardada permite:

- recordar que mostrar,
- saber horarios,
- saber pantallas,
- saber overlays,
- usar archivos ya descargados.

## 7. Caso De TV En Vivo / DirecTV / Capturadora

Si el cliente tiene DirecTV u otro proveedor, el CMS no captura esa senal.

El flujo seria:

```text
Decodificador DirecTV
        │ HDMI
        ▼
Capturadora de video
        │ USB/PCIe
        ▼
Computadora Local Linux
        │ mezcla video + overlay
        ▼
TV / Monitor
```

Visual:

```text
┌────────────────────┐
│ DirecTV / proveedor │
└─────────┬──────────┘
          │ HDMI
          ▼
┌────────────────────┐
│ Capturadora         │
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│ Device Linux        │
│ captura video       │
│ superpone imagen    │
└─────────┬──────────┘
          │ HDMI
          ▼
┌────────────────────┐
│ TV                  │
└────────────────────┘
```

El CMS solo envia instrucciones:

```text
usa capturadora 1
pon banner arriba a la derecha
usa imagen banner.png
tamano 400x120
```

Quien mezcla realmente el video con la imagen es la computadora local.

## 8. Multiples Pantallas En Una Sede

Ejemplo:

```text
Sede: Restaurante Miraflores

Pantalla 1: Menu
Pantalla 2: Partido + publicidad
Pantalla 3: Video loop promocional
```

Diagrama:

```text
┌──────────────────────────┐
│ Device Local             │
│ una computadora Linux    │
└───────┬────────┬─────────┘
        │        │
        │        │
   HDMI-1   HDMI-2   HDMI-3
        │        │        │
        ▼        ▼        ▼
┌──────────┐ ┌──────────┐ ┌──────────┐
│ TV Menu  │ │ TV Juego │ │ TV Promo │
└──────────┘ └──────────┘ └──────────┘
```

Cada pantalla puede tener configuracion distinta.

## 9. Ejemplo De Configuracion Futura

El CMS podria entregar al device algo asi:

```json
{
  "version": 15,
  "device_id": "player-miraflores-01",
  "location": {
    "id": "miraflores",
    "name": "Restaurante Miraflores"
  },
  "screens": [
    {
      "screen_id": "tv-menu",
      "name": "TV Menu",
      "output": "HDMI-1",
      "scene": {
        "type": "image",
        "media": {
          "url": "http://72.60.138.218:8080/uploads/menu-dia.png",
          "checksum": "abc123"
        }
      }
    },
    {
      "screen_id": "tv-partido",
      "name": "TV Partido",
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
            "height": 120,
            "opacity": 1
          }
        ]
      }
    },
    {
      "screen_id": "tv-promo",
      "name": "TV Promo",
      "output": "HDMI-3",
      "scene": {
        "type": "video_loop",
        "media": {
          "url": "http://72.60.138.218:8080/uploads/promo.mp4",
          "checksum": "def456"
        }
      }
    }
  ]
}
```

## 10. Que Desarrolla Martin

Martin/CMS debe desarrollar:

```text
CMS Web
Backend API
Base de datos
Subida de archivos
Configuracion por sede/pantalla
Endpoints para devices
Dashboard de monitoreo
```

En otras palabras:

```text
Martin define QUE mostrar.
```

## 11. Que Desarrolla El Compañero

El companero debe desarrollar/configurar:

```text
Device Agent Linux
Capturadora
Reproductor local
Cache offline
Salida HDMI
Mezcla video + overlay
Heartbeat hacia CMS
```

En otras palabras:

```text
El companero ejecuta COMO mostrarlo fisicamente.
```

## 12. Contrato Entre Ambos

Ambos se conectan por API.

El contrato debe decir:

- endpoint,
- metodo HTTP,
- JSON que envia,
- JSON que recibe,
- errores posibles,
- frecuencia de consulta,
- version de configuracion.

Ejemplo:

```text
POST /device/register
GET /device/config
POST /device/heartbeat
GET /device/media/:file
```

## 13. Primer Paso Actual

Ya existe endpoint de prueba:

```text
POST http://72.60.138.218:8080/device/register
```

Sirve para validar:

```text
Device puede enviar JSON al CMS.
CMS recibe y responde state provisioning.
```

Esto no es aun el registro final.

## 14. Flujo Futuro Recomendado Paso A Paso

```text
1. Admin crea cliente
2. Admin crea sede
3. Admin crea pantallas
4. Admin crea player/device
5. CMS genera enrollment_code
6. Device local se registra con enrollment_code
7. CMS vincula device con sede/pantallas
8. Device pide configuracion
9. Device descarga archivos
10. Device reproduce desde cache local
11. Device envia heartbeat
12. CMS muestra si esta online/offline
```

Visual:

```text
┌──────────────┐
│ Admin CMS    │
└──────┬───────┘
       │ crea sede/player/contenido
       ▼
┌──────────────┐
│ Backend CMS  │
│ genera config│
└──────┬───────┘
       │ entrega config + media URLs
       ▼
┌──────────────┐
│ Device Local │
│ descarga     │
│ cachea       │
│ reproduce    │
└──────┬───────┘
       │ HDMI
       ▼
┌──────────────┐
│ Pantallas    │
└──────────────┘
```

## 15. Que Pasa Si Falla Internet

Si falla internet:

```text
Device no puede pedir cambios nuevos.
Device no puede descargar archivos nuevos.
Device si puede reproducir lo ya descargado.
Device guarda eventos pendientes para reportar luego.
```

Cuando vuelve internet:

```text
Device avisa que volvio.
Device envia heartbeat.
Device consulta si hay version nueva.
Device descarga cambios pendientes.
```

## 16. Resumen Simple

```text
CMS = cerebro
Backend = API + datos
Device local = reproductor inteligente
Cache local = seguro contra caida de internet
Pantallas = salida final HDMI
```

La idea de usar computadora local es buena porque permite que el local siga mostrando contenido aunque internet falle.

El CMS no necesita controlar hardware directamente. Solo debe entregar buena configuracion y archivos. El device local interpreta esa configuracion y reproduce.
