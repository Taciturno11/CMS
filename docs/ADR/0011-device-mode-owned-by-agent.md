# ADR 0011: Device Mode Owned By Agent

## Status

Accepted

## Context

The CMS integrates with a local Device Agent running on a mini PC. A single agent can have multiple HDMI screens connected.

During design review, we clarified that an agent cannot mix business models or playback modes per screen. The agent receives one operational mode and all connected screens follow that mode.

## Decision

Define `business_model` and `mode` at device/agent level.

Rule:

```text
1 device/agent = 1 business_model + 1 mode
```

The mode is not assigned independently per screen.

Supported examples:

```text
mode = individual
  All screens behave as independent screens.
  Each screen can receive different content.

mode = videowall
  All screens form one visual canvas.
  Content is assigned to the videowall/canvas.

mode = tv_live
  The agent reproduces a capture/TV source.
  CMS can configure overlays/banners.
```

Invalid model:

```text
Same agent:
  HDMI-1 = individual
  HDMI-2 = videowall
  HDMI-3 = tv_live
```

## Consequences

Benefits:

- Simpler backend configuration model.
- Easier contract for the Device Agent developer.
- Prevents invalid mixed playback behavior inside one mini PC.
- Makes `/device/config` easier to understand.

Tradeoffs:

- If a venue needs mixed behavior at the same time, it may need more than one agent.
- Future mixed-mode support would require a new explicit technical design.

## Implementation Guidance

Backend:

```text
devices.business_model
devices.mode
```

remain the source of truth for the agent mode.

Layouts and content assignment must branch by `device.mode`:

```text
individual
  content per screen

videowall
  content per canvas

tv_live
  capture source + overlays
```

Frontend:

- The CMS should select model/mode when linking or configuring the agent.
- The UI should not allow assigning different modes to screens under the same agent.

Device Agent:

- Reads `mode` from `/device/config`.
- Applies the same mode to all screens connected to that agent.

## Source Of Truth

Related docs:

```text
docs/cms-player-backend-design.md
docs/device-enrollment-state-machine.md
```
