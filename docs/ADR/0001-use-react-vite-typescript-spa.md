# ADR 0001: Use React, Vite and TypeScript for the Web App

## Status

Accepted

## Context

The project is a digital signage CMS. It needs an admin portal, a client portal and a player view for screens. The frontend started as a local MVP and is being moved toward a scalable web app.

## Decision

Use React with Vite and TypeScript as a single page application.

Routing is handled with `react-router-dom`. Main routes:

- `/admin/*`: Unitek administrator portal.
- `/client/*`: client portal.
- `/player`: signage player output.

## Consequences

Benefits:

- Fast local development with Vite.
- TypeScript catches many mistakes early.
- SPA routing fits dashboards and admin tools.
- Player can live in same app while backend serves one build.

Tradeoffs:

- Auth protection is currently frontend-only and must be replaced by backend auth.
- More discipline needed to keep pages, layouts and features separated.

## Current Notes

Demo credentials are still in frontend:

- `admin/admin`
- `cliente/cliente`

This is temporary.
