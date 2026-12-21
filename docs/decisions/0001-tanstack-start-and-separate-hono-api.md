# 0001. TanStack Start for the web, a separate Hono API

- Status: accepted
- Date: 2026-12-21

## Context

Products built from this template need server-rendered marketing pages (landing, "alternative to"
pages) for search engines, and a client-rendered app behind a login. Later, a React Native app, an
embedded widget or a browser extension will need the same backend.

## Decision

The web app uses TanStack Start on Vite (`apps/web`). Rendering is set per route: server rendering
for marketing routes, `ssr: false` for app routes. The backend is a separate Hono API
(`apps/api`). Start's server functions are not used as an API. The contract between them is a set
of Zod schemas in `packages/shared`, parsed at runtime on both sides, because type inference does
not validate a request that crossed the network.

## Consequences

Every client talks to one HTTP API, so a mobile app needs no backend work. The web app shares the
Vite toolchain with Vitest, Tailwind and Oxc. The cost is two processes to run and CORS to
configure, and a contract that must be kept in `packages/shared` rather than inferred.
