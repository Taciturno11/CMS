# Device Phase 1 Implementation

Estado: implementado localmente.

## Objetivo

Primera version real del backend para integrar Device Agent con CMS.

Incluye:

- registro de device,
- consulta de estado/configuracion,
- envio de pantallas detectadas,
- heartbeat/status,
- endpoints admin minimos para activar y cambiar estado,
- persistencia en PostgreSQL.

## Tablas Implementadas

```text
devices
device_screens
device_heartbeats
device_events
device_config_requests
```

## Endpoints Device

### Registrar Device

```text
POST /device/register
```

Request:

```json
{
  "device": {
    "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
    "enrollment_code": "BEBI-P6DJ"
  }
}
```

Response:

```json
{
  "state": "provisioning"
}
```

Notas:

- guarda o actualiza `device_id`,
- guarda `enrollment_code`,
- conserva el estado actual si el device ya existe.

### Obtener Configuracion / Estado

```text
GET /device/config?device_id=uuid
```

Si no existe:

```json
{
  "state": "provisioning"
}
```

Si esta activado:

```json
{
  "state": "identify_screens"
}
```

Si esta listo:

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "individual",
  "config_version": 1,
  "layout": {
    "screens": [],
    "assets": []
  }
}
```

### Enviar Pantallas Detectadas

```text
POST /device/capabilities
```

Request:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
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

Response:

```json
{
  "status": "ok"
}
```

### Heartbeat / Status

```text
POST /device/status
```

Request:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
  "state": "ready",
  "mode": "individual",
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

## Endpoints Admin Minimos

### Listar Devices

```text
GET /api/devices
```

### Ver Device

```text
GET /api/devices/:deviceId
```

Incluye pantallas detectadas.

### Activar Device Por Enrollment Code

```text
POST /api/devices/activate
```

Request:

```json
{
  "enrollment_code": "BEBI-P6DJ"
}
```

Efecto:

```text
state -> identify_screens
```

### Cambiar Estado Manualmente

```text
PATCH /api/devices/:deviceId/state
```

Request:

```json
{
  "state": "ready"
}
```

Estados validos:

```text
provisioning
identify_screens
ready
```

## Flujo Probado Localmente

```text
POST /device/register
GET /device/config                  -> provisioning
POST /api/devices/activate          -> identify_screens
GET /device/config                  -> identify_screens
POST /device/capabilities           -> ok
PATCH /api/devices/:id/state ready  -> ready
GET /device/config                  -> ready + layout minimo
POST /device/status                 -> ok
```

## Pendiente Siguiente

- Vista CMS para activar enrollment code.
- Vista CMS para ver pantallas detectadas.
- Confirmacion visual de layout.
- Config `ready` real con assets/playlists.
- Seguridad device token/API key.
