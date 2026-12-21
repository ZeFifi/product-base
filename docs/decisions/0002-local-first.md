# 0002. Local first: no staging, no preview

- Status: accepted
- Date: 2026-12-21

## Context

One developer works with a coding agent. Before the first launch, there are no users to protect
and no budget for hosted environments. Every hosted environment also means credentials that an
agent could misuse.

## Decision

Everything runs locally: Postgres 17 in Docker Compose, the API and the web app with `pnpm dev`.
There is no staging, no preview deployment and no deployment at all. E-mails are written to the
log when `RESEND_API_KEY` is empty. Hosting, production migrations, backups, Sentry and the legal
pages are decided before the first launch.

## Consequences

No production credential exists, so no agent mistake can reach production. Nothing leaves the
machine by accident. The flip side is that production-only issues (cold starts, real e-mail
delivery, migrations on live data) are found later; this ADR is revisited before the first launch.
