# ADR 0008: Device Enrollment State Machine

## Status

Accepted

## Context

The hardware/device programmer introduced a three-state flow for the local signage agent:

- `provisioning`
- `identify_screens`
- `ready`

The agent shows an activation screen while provisioning, for example:

```text
ACTIVACION DE DISPOSITIVO
BEBI-P6DJ
Ir a: unitek.pe/registrar
```

The CMS must persist device registration data, including `enrollment_code`, and coordinate state transitions.

## Decision

Adopt the three-state device enrollment model as the contract between CMS backend and Device Agent.

Current endpoint:

```text
POST /device/register
```

Current response:

```json
{
  "state": "provisioning"
}
```

Next response should include:

```json
{
  "state": "provisioning",
  "enrollment_code": "BEBI-P6DJ"
}
```

## Consequences

Benefits:

- Clear shared protocol between backend and Linux agent.
- CMS can activate devices from visible enrollment codes.
- Screen detection and layout confirmation become explicit steps.
- Offline-ready playback can start only after `ready`.

Tradeoffs:

- More backend state management required.
- CMS needs device admin UI.
- Agent and CMS must keep state names stable.

## Source Of Truth

Detailed protocol:

```text
docs/device-enrollment-state-machine.md
```
