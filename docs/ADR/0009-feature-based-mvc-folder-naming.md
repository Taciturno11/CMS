# ADR 0009: Feature-Based MVC And `modules` Folder Name

## Status

Accepted

## Context

The backend architecture was reviewed against common organization styles:

- by type/layers,
- by feature,
- type + feature hybrid.

The project should scale by business/domain areas such as devices, clients, locations, screens, media and schedules.

## Decision

Use MVC organized by feature/domain.

Official name for this project:

```text
Feature-based Modular MVC
```

Spanish:

```text
MVC modular organizado por feature/dominio
```

Keep the folder name:

```text
server/src/modules
```

Each folder inside `modules` is a feature/domain module.

Example:

```text
server/src/modules/devices
  device.routes.ts
  device.controller.ts
  device.service.ts
  device.repository.ts
  device.types.ts
```

## Why Not Global Layer Folders

We are not using this:

```text
controllers/
services/
repositories/
routes/
```

That is "by type/layers". It can become harder to navigate as the CMS grows because one feature is split across many global folders.

## Why `modules` Instead Of `features`

Both names are valid.

`features` would make the architecture name obvious.

`modules` is also common in backend projects because each folder is a complete functional module:

```text
routes + controller + service + repository + types
```

Decision: keep `modules` because it is already implemented and still correctly represents feature-based organization.

## Consequences

Benefits:

- Each domain lives together.
- Easier to work on one area without jumping across global layer folders.
- Scales naturally for CMS domains.
- Still keeps MVC responsibilities inside each module.

Tradeoffs:

- New developers must understand that `modules` means feature/domain modules.
- Documentation must explicitly state this naming decision.
