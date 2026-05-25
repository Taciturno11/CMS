# ADR 0004: Work Local First Before Server Deploy

## Status

Accepted

## Context

The project is still changing quickly. Deploying every change to the public server can create confusion and break demos.

## Decision

All new work is developed and validated locally first. Server deployment happens only after user approval.

## Consequences

Benefits:

- Safer iteration.
- The server remains stable for demos.
- Easier debugging before public exposure.

Tradeoffs:

- Manual deploy step remains necessary after validation.
- Local and server versions can differ temporarily.

## Operational Rule

Do not deploy to `72.60.138.218` unless the user explicitly asks to deploy.
