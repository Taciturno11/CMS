# TV live: overlay Forma L

Fecha de referencia: 2026-06-04

## 1. Resumen

En `tv_publicidad` / `tv_live`, la Forma L funciona como una configuracion visual y operativa del overlay.

Regla actual confirmada:

```text
El CMS NO recorta la imagen.
El CMS NO genera una imagen nueva para Forma L.
El CMS envia la imagen original completa.
El Agent renderiza esa imagen dentro de la zona en Forma L.
```

La geometria de la L se define con:

- `overlay.position = "L"`
- `overlay.size.left_percent`
- `overlay.size.bottom_percent`

El contenido se define con:

- `overlay.content.type`
- `overlay.content.source`
- `overlay.content.fit`

## 2. Responsabilidades

### CMS

El CMS es el configurador visual y fuente de verdad de la configuracion.

Debe:

- permitir seleccionar `position = "L"`;
- permitir definir `left_percent`;
- permitir definir `bottom_percent`;
- permitir asignar una imagen o video como overlay;
- guardar la configuracion en backend;
- entregar `/device/config` con la imagen original;
- mostrar preview visual para que el admin entienda la composicion.

No debe:

- cortar la imagen;
- generar un PNG transparente con forma de L;
- reemplazar `content.source` por `generated/l-overlays/...`;
- duplicar la logica de render del Agent.

### Device Agent

El Agent es quien renderiza realmente la pantalla.

Debe:

- leer `overlay.position = "L"`;
- leer `overlay.size.left_percent`;
- leer `overlay.size.bottom_percent`;
- cargar `overlay.content.source`;
- dibujar/renderizar la imagen completa dentro de la zona L;
- dejar libre el espacio restante para la capturadora en vivo.

## 3. JSON correcto

Ejemplo actual correcto para Forma L:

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
}
```

## 4. JSON incorrecto anterior

Antes el CMS podia responder:

```json
{
  "overlay": {
    "enabled": true,
    "position": "L",
    "content": {
      "type": "image",
      "source": "generated/l-overlays/img-1780067864202__l_1280x720_left25_bottom25.png",
      "fit": "contain"
    },
    "size": {
      "left_percent": 25,
      "bottom_percent": 25
    }
  }
}
```

Eso es incorrecto para el contrato actual.

Problema:

```text
El CMS enviaba una imagen derivada/pre-recortada.
El Agent esperaba la imagen original.
El Agent ya sabia renderizar la geometria L.
La logica quedaba duplicada entre CMS y Agent.
```

## 5. Comparacion

| Campo | Antes | Ahora |
|---|---|---|
| `overlay.position` | `"L"` | `"L"` |
| `overlay.size.left_percent` | Se enviaba | Se envia |
| `overlay.size.bottom_percent` | Se enviaba | Se envia |
| `overlay.content.source` | `generated/l-overlays/...png` | archivo original, por ejemplo `img-1780599996199.jpeg` |
| Render de la L | CMS generaba asset derivado + Agent renderizaba | Agent renderiza usando geometria |
| Contrato | Confuso / duplicado | Limpio |

## 6. Interpretacion visual

Si `left_percent = 25` y `bottom_percent = 25`, el Agent debe reservar una zona con forma de L:

```text
┌─────────────── pantalla completa ───────────────┐
│ overlay │                                      │
│ overlay │             TV live                  │
│ overlay │          capturadora                 │
│ overlay │                                      │
│ overlay ├──────────────────────────────────────│
│ overlay overlay overlay overlay overlay overlay │
└────────────────────────────────────────────────┘
```

El CMS envia la imagen completa. El Agent decide como dibujarla dentro de esa zona L.

## 7. Regla importante

No volver a introducir generacion backend tipo:

```text
uploads/generated/l-overlays/...
generated/l-overlays/...
```

No agregar dependencias de procesamiento de imagen para resolver Forma L en backend.

La Forma L pertenece al render del Agent.

## 8. Criterio de aceptacion

Cuando `overlay.position = "L"`, `/device/config` debe devolver:

```text
content.source = archivo original subido/asignado
```

No debe devolver:

```text
content.source = generated/l-overlays/...
```

El resto del contrato se mantiene:

- `position = "L"`;
- `size.left_percent`;
- `size.bottom_percent`;
- `visibility`;
- `input`.
