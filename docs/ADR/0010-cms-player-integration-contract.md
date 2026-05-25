# ADR 0010: CMS Player Integration Contract

## Status

Accepted

## Context

The Device Agent developer delivered a first integration report. The agent will run locally on mini PCs and communicate with the CMS by HTTP APIs. It supports offline cache, HDMI screen detection, multimedia playback, videowall and HDMI capture with overlays.

## Decision

Adopt the reported CMS <-> Player flow as the design basis for backend development.

Core states:

```text
provisioning
identify_screens
ready
```

Core device endpoints:

```text
POST /device/register
GET  /device/config?device_id=uuid
POST /device/capabilities
POST /device/status
```

## Consequences

Benefits:

- Backend can be designed around real agent behavior.
- Offline-first flow becomes explicit.
- Screen detection and layout confirmation become first-class backend concepts.
- CMS can support menu, videowall and TV/capture modes.

Tradeoffs:

- More backend modules and tables are required.
- Security model still needs definition.
- Final `ready` JSON must be agreed before full implementation.

## Source Of Truth

Detailed design:

```text
docs/cms-player-backend-design.md
```
