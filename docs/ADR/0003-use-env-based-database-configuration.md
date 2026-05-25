# ADR 0003: Use Environment-Based Database Configuration

## Status

Accepted

## Context

The project must run locally first. Later, it may need another database in production. The database should be easy to change without rewriting repositories.

## Decision

Use `server/.env` for backend runtime configuration and Knex as database access layer.

Current local default:

```env
DATABASE_CLIENT=sqlite
DATABASE_URL=./runtime_data/cms.sqlite
```

Supported planned clients:

- `sqlite`
- `postgres`
- `mysql`

## Consequences

Benefits:

- Local development works without installing a DB server.
- Future migration to PostgreSQL or MySQL is configuration-driven.
- Repositories can depend on Knex instead of a database-specific package.

Tradeoffs:

- Database-specific features should be avoided until we choose production DB.
- Migrations must be written carefully to stay portable.

## Current Notes

`server/.env` is private and ignored by git. `server/.env.example` is committed as template.
