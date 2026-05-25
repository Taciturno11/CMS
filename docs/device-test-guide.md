# Guia De Prueba: Comunicacion Device -> CMS

Esta guia explica exactamente que debe enviar tu companero, que recibe como respuesta y que puedes revisar tu.

## Endpoint Actual Para La Prueba

Tu companero debe usar este endpoint:

```text
POST http://72.60.138.218:8080/device/register
```

Respuesta esperada:

```json
{
  "state": "provisioning"
}
```

`/device/config` quedo como endpoint anterior de debug/compatibilidad. Para esta prueba nueva usar `/device/register`.

## Objetivo De Esta Prueba

Confirmar que la computadora del local puede comunicarse con el CMS por internet.

No estamos probando todavia contenido, pantallas ni videos.

Solo probamos esto:

```text
Computadora del local envia mensaje
CMS recibe mensaje
CMS responde "ok"
```

## Diagrama General

```text
┌────────────────────────────┐
│ Computadora de tu compañero│
│ Local / Device Agent       │
└──────────────┬─────────────┘
               │
               │ 1. Envia JSON por HTTP
               │ POST /device/config
               ▼
┌────────────────────────────┐
│ Servidor CMS               │
│ http://72.60.138.218:8080  │
└──────────────┬─────────────┘
               │
               │ 2. Guarda mensaje
               ▼
┌────────────────────────────┐
│ PostgreSQL del servidor    │
│ BD: unitek_signage         │
└──────────────┬─────────────┘
               │
               │ 3. Backend responde
               ▼
┌────────────────────────────┐
│ Computadora de tu compañero│
│ Recibe "ok, recibido"      │
└────────────────────────────┘
```

## Que Envia Tu Compañero

Tu companero envia una peticion HTTP tipo `POST`.

URL:

```text
http://72.60.138.218:8080/device/config
```

Body JSON:

```json
{
  "device": {
    "device_id": "",
    "enrollment_code": ""
  }
}
```

### Explicado Simple

Ese JSON significa:

```text
Hola CMS.
Soy una computadora/device.
Estos son mis datos.
Confirmame si recibes mi mensaje.
```

Por ahora los valores pueden ir vacios:

```json
{
  "device_id": "",
  "enrollment_code": ""
}
```

Mas adelante tendran valores reales:

```json
{
  "device_id": "local-miraflores-player-01",
  "enrollment_code": "UNI-ABCD-1234"
}
```

## Que Recibe Tu Compañero

Si todo funciona, tu companero recibe esta respuesta:

```json
{
  "status": "ok",
  "received": true,
  "message": "Device config recibido por CMS.",
  "data": {
    "request_id": "2f6610e3-1822-4825-8766-d02e50d84596",
    "device_id": "",
    "enrollment_code": "",
    "received_at": "2026-05-15T00:48:14.028Z"
  }
}
```

### Explicado Simple

La respuesta significa:

```text
CMS recibio el JSON correctamente.
CMS lo guardo.
CMS genero un request_id.
```

Campos importantes:

```text
status: "ok"
```

Todo salio bien.

```text
received: true
```

El CMS recibio el mensaje.

```text
request_id
```

Identificador unico de esa prueba.

```text
received_at
```

Fecha/hora en que el CMS recibio el mensaje.

## Diagrama De Envio Y Respuesta

```text
TU COMPAÑERO
┌──────────────────────────┐
│ Envia                    │
│ POST /device/config      │
│                          │
│ {                        │
│   device: {              │
│     device_id: "",       │
│     enrollment_code: ""  │
│   }                      │
│ }                        │
└────────────┬─────────────┘
             │
             ▼
CMS BACKEND
┌──────────────────────────┐
│ Recibe JSON              │
│ Valida estructura        │
│ Guarda en PostgreSQL     │
└────────────┬─────────────┘
             │
             ▼
TU COMPAÑERO
┌──────────────────────────┐
│ Recibe respuesta         │
│                          │
│ {                        │
│   status: "ok",          │
│   received: true         │
│ }                        │
└──────────────────────────┘
```

## Que Debe Hacer Tu Compañero

Si usa PowerShell:

```powershell
$body = @{
  device = @{
    device_id = ""
    enrollment_code = ""
  }
} | ConvertTo-Json -Depth 4

Invoke-RestMethod `
  -Uri "http://72.60.138.218:8080/device/config" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

Si usa curl:

```bash
curl -X POST http://72.60.138.218:8080/device/config \
  -H "Content-Type: application/json" \
  -d '{"device":{"device_id":"","enrollment_code":""}}'
```

## Que Debes Hacer Tu

Despues de que tu companero envie el JSON, tu puedes abrir:

```text
http://72.60.138.218:8080/device/config/last
```

Eso muestra el ultimo mensaje recibido.

Ejemplo:

```json
{
  "status": "ok",
  "data": {
    "request_id": "2f6610e3-1822-4825-8766-d02e50d84596",
    "device_id": "",
    "enrollment_code": "",
    "payload": {
      "device": {
        "device_id": "",
        "enrollment_code": ""
      }
    },
    "received_at": "2026-05-15T00:48:14.028Z"
  }
}
```

Si ves eso, significa:

```text
El mensaje de tu companero llego al CMS.
```

## Que No Tiene Que Hacer Tu Compañero

Tu companero NO debe conectarse a PostgreSQL.

Tu companero NO necesita usuario ni password de base de datos.

Tu companero NO entra al servidor.

Solo usa:

```text
http://72.60.138.218:8080/device/config
```

## Resumen Final

Tu companero envia:

```json
{
  "device": {
    "device_id": "",
    "enrollment_code": ""
  }
}
```

Al endpoint:

```text
POST http://72.60.138.218:8080/device/config
```

Tu companero recibe:

```json
{
  "status": "ok",
  "received": true
}
```

Tu revisas:

```text
GET http://72.60.138.218:8080/device/config/last
```

Si aparece el mensaje, la comunicacion funciona.
