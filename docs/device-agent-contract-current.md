# Contrato actual CMS <-> Device Agent

Fecha de referencia: 2026-05-27

Este documento describe el contrato operativo actual entre el CMS de Unitek y el Device Agent instalado en Android Box / mini PC.

## 1. Principios

- El CMS administra configuracion, clientes, sedes, contenido, layouts y monitoreo.
- El Device Agent detecta hardware, consulta configuracion, cachea assets y reproduce contenido.
- `device_id` es la identidad persistente del equipo.
- `enrollment_code` sirve para vinculacion/activacion desde el panel admin.
- El Agent debe conservar localmente:
  - `device_id`,
  - `enrollment_code`,
  - ultima configuracion valida,
  - assets descargados/cache,
  - manifiesto local de assets.
- Si el CMS no responde con JSON valido, el Agent debe usar fallback local y ultima configuracion valida.
- `/device/*` es contrato publico del Agent. No debe modificarse sin decision explicita.

## 2. Estados

Estados oficiales:

```text
provisioning
identify_screens
ready
```

No crear estados nuevos sin coordinacion con el equipo del Agent.

### provisioning

El Agent esta registrado o instalado, pero pendiente de vinculacion/configuracion completa.

### identify_screens

El Agent ya esta vinculado y debe detectar/reporte hardware.

### ready

El Agent esta listo para reproducir contenido.

Reglas actuales:

- Requiere cliente valido.
- Requiere sede valida.
- Requiere al menos una pantalla detectada.
- Requiere configuracion suficiente para runtime.

## 3. POST /device/register

Registra/upsertea la identidad del device.

Request:

```json
{
  "device": {
    "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
    "enrollment_code": "BEBI-P6DJ"
  }
}
```

Response segura esperada:

```json
{
  "state": "provisioning"
}
```

Notas:

- Este endpoint no devuelve configuracion completa.
- No devuelve layout.
- No devuelve pantallas.
- No devuelve capturadoras.
- No devuelve datos de cliente/sede.
- Si el mismo `device_id` vuelve a registrarse, no debe crearse como dispositivo nuevo.

## 4. GET /device/config

Endpoint:

```text
GET /device/config?device_id=<device_id>
```

Debe devolver siempre JSON valido.

### provisioning

```json
{
  "state": "provisioning"
}
```

### identify_screens

```json
{
  "state": "identify_screens",
  "business_model": "menu_digital"
}
```

Nota: si el codigo actual responde solo `{ "state": "identify_screens" }`, debe tratarse como compatibilidad actual y documentarse antes de cambiarlo.

### ready: menu digital individual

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

Nota: `mode: "menu"` fue una compatibilidad antigua del runtime. El contrato actual confirmado con el Agent usa `mode: "individual"` para `menu_digital` individual. No confundir `business_model: "menu_digital"` con `mode: "individual"`.

### ready: videowall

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

### ready: TV + publicidad

```json
{
  "state": "ready",
  "business_model": "tv_publicidad",
  "mode": "tv_live",
  "layout": {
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

Nota: el runtime actual puede devolver `mode: "tv"` y `layout.type: "single"` por compatibilidad. No cambiarlo sin validar impacto con el Agent.

## 5. POST /device/capabilities

El Agent reporta capacidades de hardware detectadas.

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

Response:

```json
{
  "status": "ok"
}
```

Reglas:

- `screens` representa pantallas/salidas HDMI.
- `capture_devices` representa capturadoras/entradas de video.
- No mezclar capturadoras dentro de `screens`.
- No guardar `capture_devices` dentro de `device_screens`.
- No tratar `hdmi_capture_1` como pantalla.
- `device_screens` debe manejar solo salidas como `HDMI-1`, `HDMI-2`, `HDMI-3`, etc.
- Puede haber X cantidad de pantallas.
- Puede haber X cantidad de capturadoras.
- No asumir que existen solo 1 o 2 HDMI.
- No hardcodear `HDMI-1` ni `HDMI-2`.
- El Agent reenvia capabilities cuando conecta o desconecta una pantalla o capturadora.
- No borrar pantallas ni capturadoras automaticamente todavia.

Interpretacion actual:

- El backend actual procesa pantallas como upsert por `device_id + output`.
- La persistencia de capturadoras queda pendiente para una fase posterior.
- Antes de implementar stale screens/stale capture devices debe acordarse la semantica final del payload.

## 6. POST /device/status

Heartbeat/estado del Agent.

Payload basico actual:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
  "state": "ready",
  "mode": "tv_live",
  "agent_version": "0.1.0",
  "local_ip": "192.168.1.20"
}
```

Response:

```json
{
  "status": "ok"
}
```

Reglas:

- Online/offline se deriva de `last_seen_at`.
- Offline no significa pantalla desconectada.
- Offline no significa capturadora inactiva.
- No mezclar heartbeat de Agent con disponibilidad HDMI/capturadora.

## 7. Modelos y modos

Modelos:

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

No mezclar modos por pantalla dentro del mismo Agent.

## 8. TV + publicidad

TV + publicidad usa capturadora como entrada de video y overlay como publicidad.

Reglas:

- `input_source` puede ser manual por ahora, por ejemplo `hdmi_capture_1`.
- `capture_devices` permitira validar y alertar si la capturadora esta disponible.
- `overlay.enabled = false` significa que no se muestra banner.
- El overlay puede ser imagen o video.
- `position` puede ser `bottom`, `top`, `left`, `right` o `L` segun pruebas actuales.
- `size` puede ser 20 o 25.
- `visibility` puede ser `permanent` o `timed`.
- Para banner animado se manejan `visible_seconds` y `hidden_seconds`.

### Forma L

Para `overlay.position = "L"`:

- El CMS envia la imagen/video original completo en `overlay.content.source`.
- El CMS no recorta la imagen.
- El CMS no genera assets derivados en `generated/l-overlays/...`.
- El Agent renderiza la zona en Forma L usando `position: "L"` y `size.left_percent` / `size.bottom_percent`.
- El espacio restante queda para la capturadora en vivo.

Ejemplo correcto:

```json
{
  "overlay": {
    "enabled": true,
    "position": "L",
    "content": {
      "type": "image",
      "source": "img-1780599996199.jpeg",
      "fit": "contain"
    },
    "size": {
      "left_percent": 25,
      "bottom_percent": 25
    },
    "visibility": {
      "mode": "timed",
      "visible_seconds": 15,
      "hidden_seconds": 5,
      "transition_seconds": 1
    }
  }
}
```

Ejemplo incorrecto para el contrato actual:

```json
{
  "content": {
    "type": "image",
    "source": "generated/l-overlays/img-1780067864202__l_1280x720_left25_bottom25.png",
    "fit": "contain"
  }
}
```

Documento especifico:

```text
docs/tv-live-forma-l-overlay.md
```

## 9. Reglas actuales de consistencia

- `ready` requiere cliente valido.
- `ready` requiere sede valida.
- `ready` requiere al menos una pantalla detectada.
- No se puede asignar contenido sin pantallas.
- No se puede eliminar media usada.
- `getRuntimeConfig` debe responder seguro si detecta inconsistencia.
- `/device/*` no debe protegerse con JWT de usuario web.

## 10. Pendientes

- Implementar persistencia de `capture_devices`.
- Implementar stale screens.
- Implementar stale capture_devices.
- Agregar campos como:
  - `is_detected`,
  - `last_reported_at`,
  - `missing_since`.
- Mostrar alertas en UI.
- No borrar fisicamente pantallas ni capturadoras.
- No borrar assignments automaticamente.
- No crear CRUD manual de `screens` todavia.
- No cambiar contrato `/device/*` sin decision explicita.

## 11. Notas para siguientes fases

Siguiente fase recomendada:

```text
Backend de capabilities dinamico para screens + capture_devices.
```

Estrategia recomendada:

- Mantener `device_screens` para salidas HDMI.
- Crear modelo separado para capturadoras.
- Tratar stale hardware con flags/timestamps, no con borrado fisico.
- Mantener compatibilidad del Agent.
- Documentar cualquier cambio antes de implementarlo.
