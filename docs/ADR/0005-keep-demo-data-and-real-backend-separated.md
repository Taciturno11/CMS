# ADR 0005: Keep Demo Data and Real Backend Separated

## Status

Accepted

## Context

The frontend currently has realistic mock data for admin and client dashboards. The backend is starting but does not yet expose complete CRUD APIs.

## Decision

Keep mock data in `src/data/mock` for UI demos while backend modules are built incrementally.

Backend APIs will replace mock data module by module.

## Consequences

Benefits:

- Frontend can keep improving without waiting for every API.
- Demo remains usable.
- Backend can be implemented in clean stages.

Tradeoffs:

- Some UI data is not persisted yet.
- Developers must know which screens are demo-only.

## Next Steps

Start replacing mock data with API data in this order:

1. Auth.
2. Clients.
3. Locations.
4. Screens.
5. Players.
6. Content.
7. Schedules.
