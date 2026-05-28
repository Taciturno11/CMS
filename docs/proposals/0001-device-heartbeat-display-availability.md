# Propuesta 0001: Heartbeat Del Device Con Disponibilidad De Displays

## Estado

Propuesto, pendiente de validacion con el desarrollador del Device Agent.

## Contexto

El CMS ya puede saber si un Device Agent esta online guardando la ultima fecha de heartbeat en `devices.last_seen_at`.

Regla actual:

```text
El agent envia POST /device/status cada 30-60 segundos.
El CMS guarda last_seen_at.
El CMS marca el agent online/offline desde last_seen_at.
```

El CMS tambien puede guardar salidas HDMI/display detectadas desde:

```text
POST /device/capabilities
```

Ese endpoint sirve para la deteccion inicial de pantallas durante `identify_screens`, pero no prueba que cada HDMI siga conectado despues.

Brecha actual:

```text
El CMS sabe que displays fueron detectados antes.
El CMS todavia no sabe disponibilidad HDMI/display en vivo.
```

## Propuesta

Se propone extender `POST /device/status` para que el Device Agent reporte la disponibilidad actual de displays en cada heartbeat.

Si se acepta esta propuesta, el heartbeat seguiria siendo la fuente para saber si el agent esta online/offline y tambien pasaria a ser la fuente para saber si cada HDMI/display esta conectado/desconectado en vivo.

Request propuesto:

```json
{
  "device_id": "uuid-del-agent",
  "state": "ready",
  "mode": "individual",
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

Reglas propuestas:

```text
connected = true
  El HDMI/display esta detectado actualmente por el agent.

connected = false
  El HDMI/display es conocido por el agent, pero no esta detectado actualmente.

screens omitted
  El CMS actualiza solo el heartbeat del agent.
  El CMS no cambia la disponibilidad de displays.
```

## Consecuencias Si Se Acepta

Beneficios:

- El CMS puede mostrar agent online/offline.
- El CMS puede mostrar HDMI/display conectado/desconectado.
- El admin puede diferenciar entre agent apagado y un cable/display HDMI desconectado.
- `POST /device/capabilities` queda enfocado en descubrimiento de pantallas.
- `POST /device/status` podria convertirse en monitoreo operativo.

Costos:

- Backend necesita persistir estado en vivo de displays.
- Frontend necesita estados visuales para pantallas conectadas/desconectadas.
- El agent debe detectar salidas repetidamente, no solo una vez durante el enrolamiento.

## Guia De Implementacion Propuesta

Backend podria agregar campos de estado en vivo a `device_screens` o a una tabla relacionada de status.

Campos minimos propuestos en `device_screens`:

```text
is_connected
last_seen_at
last_status_payload_json
```

Si `POST /device/status` incluye `screens`:

```text
1. Actualizar devices.last_seen_at.
2. Insertar fila en device_heartbeats.
3. Por cada screen reportada:
   - buscar por device_id + output_name
   - actualizar is_connected
   - actualizar resolution/width/height si esta conectada
   - actualizar last_seen_at si esta conectada
4. No borrar pantallas ausentes del heartbeat.
```

Frontend podria mostrar:

```text
Agent online
  last_seen_at es reciente.

Agent offline
  last_seen_at es antiguo.

Display conectado
  device_screens.is_connected = true.

Display desconectado
  device_screens.is_connected = false.
```

Umbral offline sugerido:

```text
Agent offline despues de 2-3 intervalos de heartbeat perdidos.
```

Para la UI actual, 2 minutos es aceptable si el heartbeat corre cada 30-60 segundos.

## Relacion Con Endpoints Existentes

`POST /device/capabilities`:

```text
Deteccion inicial o explicita de pantallas.
Usado principalmente en identify_screens.
Crea/actualiza outputs conocidos y datos de layout.
```

`POST /device/status`:

```text
Heartbeat repetido.
Usado en ready y otros estados.
Actualiza online/offline y disponibilidad de displays en vivo.
```

## Preguntas Abiertas

- El CMS debe crear automaticamente outputs desconocidos desconectados, o solo aceptar outputs ya conocidos desde capabilities?
- El agent debe reportar todos los outputs en cada heartbeat o solo los que cambiaron?
- El CMS debe guardar historial completo de status de displays o solo el ultimo estado?
- Un cambio de resolucion debe disparar una revision de layout?

## Docs Relacionados

```text
docs/device-enrollment-state-machine.md
docs/cms-player-backend-design.md
docs/ADR/0010-cms-player-integration-contract.md
```
