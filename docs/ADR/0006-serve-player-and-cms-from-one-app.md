# ADR 0006: Serve CMS and Player from One Web App

## Status

Accepted

## Context

The system needs both a CMS panel and a signage player. The player must be easy to open on displays, Android boxes or local devices.

## Decision

Serve CMS and player from the same React build and backend.

Current paths:

- `/`: login and portal redirect.
- `/admin/*`: administrator CMS.
- `/client/*`: client portal.
- `/player`: signage player.

Legacy query mode is still supported through app mode helpers.

## Consequences

Benefits:

- Simple deployment.
- Same server can host API, uploaded media and player output.
- Easier local testing.

Tradeoffs:

- Player and CMS must avoid sharing UI state accidentally.
- Future device agent may become a separate service.
