# AGENTS.md

Instructions for coding agents working in this repository. Each rule says why it exists. The
rules that must never be broken are also enforced by a tool; this file explains them, the tools
refuse the change.

## Checks

Run `bash scripts/check.sh` before saying a task is done, and paste its output in your answer. It
runs the build, format, lint, types, forbidden patterns, Knip, dependency-cruiser, React Doctor and
Vitest, and lists every check that failed. A task with a failing check is not done, even if the
failure looks unrelated: say so instead of working around it. OMP runs the script again when you
stop, and sends you back to work while it fails.

You cannot edit the files that define the checks, nor skip the Git hooks, because passing checks
prove nothing when their author can weaken them. Installing an OMP plugin is blocked too: it runs
with the owner's rights, so the owner reads it first.

Playwright, Lighthouse, size-limit, gitleaks, OSV-Scanner and `pnpm audit` run in CI only, because
they are too slow for every turn. When you change a user journey, also run `pnpm build` then
`pnpm e2e`, since `check.sh` does not open a browser.

Tests that touch the database need Postgres. Start it with `pnpm db:up`; `check.sh` starts it
itself when nothing answers on `DATABASE_URL`.

## What the code doesn't show

- Everything runs locally. There is no staging, no preview and no deployment, so there are no
  production credentials anywhere, and no command you run can reach production.
- The repository is public. Use test values only, in code, fixtures, docs and commit messages:
  anything committed stays readable in every clone, even after the repo goes private.
- Publishing a package and deleting Docker volumes are blocked, because neither can be undone.
- The interface text is in English.
- Marketing routes (landing, "alternative to" pages) keep server rendering, because search engines
  and link previews need the HTML. Routes of the app behind a login can set `ssr: false`.
- CodeGraph tools exist only on the owner's machine. When they are available, look at the callers
  and the impact of a symbol before changing a protected pattern or a schema in `packages/shared`,
  because both the API and every client depend on those schemas. In a cloud session or in CI, use
  regular search instead.

## Protected patterns

These patterns protect customers' data and money. Each one is checked by a tool, named below.

- **No server value in a client.** Code in `apps/web` and `apps/mobile` ships to the user's device,
  so database URLs, API keys and anything named `SECRET` must stay in `apps/api`. Anything prefixed
  with `VITE_` is public. Checked by `scripts/check-forbidden.mjs` (secret-in-client) and
  dependency-cruiser (client-imports-server-package, client-imports-api).
- **Every query on customer data filters by the signed-in account.** Without the filter, one
  customer reads another's data. Every table holding customer data has an `account_id`; every
  route that reads it has an integration test that calls it as another account and expects a
  refusal.
- **Payment webhooks verify their signature before reading anything.** An unsigned event could
  grant a paid plan for free. Each webhook route has a test that sends an unsigned event and
  expects a refusal.
- **Plan limits are enforced in the API.** A limit checked only in the interface can be bypassed
  with a direct request. Each limit has a test with a free account going past it.
- **Migrations are append-only once on `main`.** A migration that already ran somewhere will not
  run again, so editing it silently splits the schemas. Write a new migration instead.
  `drizzle-kit push` is blocked because it changes the database without one. Checked by
  `check-forbidden.mjs` (migration-changed).
- **TypeScript and lint are never relaxed to make a build pass.** The strict options and the lint
  rules catch the bugs agents write most often (forgotten `await`, unchecked indexes). Fix the
  code, not the config. Checked by `check-forbidden.mjs` (lint-weakened, typescript-weakened), and
  the config files are protected by the agent's deny rules.
- **The architecture stays layered.** Packages never import an app, the API never imports a
  client, and there are no import cycles, so each app can be built and shipped on its own. Checked
  by dependency-cruiser.

## Tests

Add tests freely. Never delete, skip or focus one (`.skip`, `.only`, `xit`, `fdescribe`...): a
skipped test hides the bug it was written for. If a test looks wrong, stop and explain why instead
of changing it. Checked by `check-forbidden.mjs` (deleted-test, focused-or-disabled-test) and by
Oxlint.

`tests/acceptance/` defines when a large task is done. The owner writes and reviews those tests
before the code exists, and you cannot edit them: make them pass.

## Secrets

Never print a secret in an answer, a log, a test snapshot or a commit message, even a test one
that looks harmless: logs and commits are public. You cannot read `.env` or `.env.local`, nor run
the Varlock commands that print a value: `.env.schema` names and describes every variable, which is
all you need to use one.

## Pull requests

Work on a branch and never merge: the owner merges after review and after the `check` job passes.
Git commands that discard changes and forced pushes are blocked, because lost work cannot be
recovered: commit or stash what is in your way.
Describe in the pull request the tests you ran with their output, the decisions you made, the
risk, and how to roll the change back. When you make a decision that outlives the task (a library,
a pattern, a trade-off), add a short record in `docs/decisions/` from `0000-template.md`, so the
next session knows why.
