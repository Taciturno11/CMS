# ADR 0007: Add Device Config Validation Endpoint

## Status

Accepted

## Context

The team has two responsibilities:

- CMS web/backend, handled by Martin.
- Local venue hardware/device setup, handled by teammate.

The venue computer needs to validate communication with the CMS by sending a device payload.

## Decision

Add a public backend endpoint outside `/api`:

```text
POST /device/register
```

Expected payload:

```json
{
  "device": {
    "device_id": "",
    "enrollment_code": ""
  }
}
```

The endpoint validates the payload, stores every received request and responds with `{ "state": "provisioning" }`.

A local debug endpoint exists:

```text
GET /device/config/last
```

## Consequences

Benefits:

- Hardware teammate can test CMS communication early.
- CMS can prove payload reception.
- Every request is persisted for debugging.

Tradeoffs:

- This is not yet real secure device enrollment.
- Later this endpoint must verify enrollment code, device ownership and permissions.
