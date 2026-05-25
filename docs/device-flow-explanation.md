# Flujo CMS + Computadora del Local

Esta documentacion explica que esta pidiendo el companero de hardware y como encaja con el CMS.

## Endpoint Actual

Para la prueba actual, el device debe llamar:

```text
POST http://72.60.138.218:8080/device/register
```

Y el CMS debe responder:

```json
{
  "state": "provisioning"
}
```

## Idea General

El CMS no se conecta directo a las TVs.

El CMS se comunica con una computadora ubicada en el local. Esa computadora se conecta por HDMI a los monitores.

```text
┌──────────────────────┐
│ Martin               │
│ CMS Web              │
│ Administra contenido │
└──────────┬───────────┘
           │
           │ Internet / API
           ▼
┌──────────────────────┐
│ Servidor CMS         │
│ Backend + BD         │
│ 72.60.138.218:8080   │
└──────────┬───────────┘
           │
           │ La computadora del local pregunta:
           │ "Que contenido debo mostrar?"
           ▼
┌──────────────────────┐
│ Computadora Local    │
│ Device Agent         │
│ Local / Restaurante  │
└──────────┬───────────┘
           │ HDMI
           ▼
┌──────────────────────┐
│ TVs / Monitores      │
│ Muestran contenido   │
└──────────────────────┘
```

## Que Esta Pidiendo Tu Companero

Tu companero quiere probar si la computadora del local puede hablar con el CMS.

Por eso pide este endpoint:

```text
POST http://72.60.138.218:8080/device/config
```

Y quiere mandar este JSON:

```json
{
  "device": {
    "device_id": "",
    "enrollment_code": ""
  }
}
```

Eso significa:

```text
"Hola CMS, soy una computadora/device.
Te envio mis datos.
Confirmame si recibiste mi mensaje."
```

## Que Significa Cada Campo

### device_id

Es el identificador unico de la computadora del local.

Ejemplo:

```text
player-local-jockey-01
```

Sirve para que el CMS sepa que computadora esta llamando.

### enrollment_code

Es un codigo de vinculacion.

Ejemplo:

```text
UNI-2026-X7K9
```

Sirve para decir:

```text
"Esta computadora tiene permiso para registrarse en el CMS."
```

## Flujo Simple de Prueba

Esto es lo que tu companero quiere validar ahora:

```text
┌──────────────────────┐
│ Computadora Local    │
└──────────┬───────────┘
           │
           │ POST /device/config
           │ {
           │   "device": {
           │     "device_id": "",
           │     "enrollment_code": ""
           │   }
           │ }
           ▼
┌──────────────────────┐
│ Backend CMS          │
│ Recibe JSON          │
└──────────┬───────────┘
           │
           │ Responde:
           │ "ok, recibido"
           ▼
┌──────────────────────┐
│ Computadora Local    │
│ Confirma conexion    │
└──────────────────────┘
```

## Importante

Esto todavia no es el sistema completo.

Esta primera prueba solo valida:

```text
Computadora local -> CMS
CMS recibe -> CMS responde OK
```

No valida todavia:

- si el device existe realmente,
- si el codigo es correcto,
- si pertenece a una sede,
- que pantallas tiene asignadas,
- que contenido debe descargar,
- si esta online/offline,
- permisos o seguridad real.

## Flujo Futuro Completo

Mas adelante el flujo deberia ser:

```text
1. Admin crea sede en CMS
2. Admin crea player/pantalla en CMS
3. CMS genera enrollment_code
4. Computadora local manda device_id + enrollment_code
5. CMS valida codigo
6. CMS vincula computadora con sede/pantallas
7. Computadora local pide configuracion
8. CMS responde contenido asignado
9. Computadora descarga media
10. Computadora reproduce por HDMI
11. Computadora manda heartbeat/status al CMS
```

Visual:

```text
┌─────────────┐
│ Admin CMS   │
└──────┬──────┘
       │ crea sede/player
       ▼
┌─────────────┐
│ CMS Backend │
│ genera code │
└──────┬──────┘
       │ enrollment_code
       ▼
┌─────────────┐
│ Device      │
│ se registra │
└──────┬──────┘
       │ pide config/contenido
       ▼
┌─────────────┐
│ CMS Backend │
│ responde    │
└──────┬──────┘
       │ contenido + reglas
       ▼
┌─────────────┐
│ Device      │
│ reproduce   │
└──────┬──────┘
       │ HDMI
       ▼
┌─────────────┐
│ TVs         │
└─────────────┘
```

## Resumen Para Martin

Tu companero no te esta pidiendo toda la integracion final.

Te esta pidiendo el primer puente:

```text
Computadora del local puede enviar JSON al CMS.
CMS puede recibirlo y responder OK.
```

Despues de validar eso, se construye el flujo real de registro, asignacion de sede/pantalla y descarga de contenido.
