# Device Integration

## Purpose

This document describes the first communication test between venue device/computer and CMS.

## Endpoint

Local:

```text
POST http://localhost:8080/device/register
```

Server after approved deploy:

```text
POST http://72.60.138.218:8080/device/register
```

## Request Body

```json
{
  "device": {
    "device_id": "",
    "enrollment_code": ""
  }
}
```

Both values must be strings. Empty strings are accepted for the first validation test.

## Success Response

```json
{
  "state": "provisioning"
}
```

## Debug Latest Request

```text
GET http://localhost:8080/device/config/last
```

Returns latest payload received by CMS.

## PowerShell Test

```powershell
$body = @{
  device = @{
    device_id = ""
    enrollment_code = ""
  }
} | ConvertTo-Json -Depth 4

Invoke-RestMethod `
  -Uri "http://localhost:8080/device/register" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

## Curl Test

```bash
curl -X POST http://localhost:8080/device/register \
  -H "Content-Type: application/json" \
  -d '{"device":{"device_id":"","enrollment_code":""}}'
```

## Current Scope

This endpoint only validates communication and stores the payload.

Next device work:

1. Generate real enrollment codes in CMS.
2. Match device to client/location/player.
3. Issue device token.
4. Let device pull assigned screen/player configuration.
5. Add heartbeat/status endpoint.
