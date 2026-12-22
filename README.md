# product-base

The starting point for my full-stack products: a TanStack Start web app and a Hono API sharing
runtime-validated Zod schemas, with checks strict enough to let a coding agent write most of the
code.

Copyright © 2026. All rights reserved. The code is public so it can be read; it is not licensed for
reuse.

## Stack

TanStack Start (React 19, Vite 8, Tailwind CSS v4) in `apps/web`, Hono 5 on Node 24 in `apps/api`,
Postgres 17 with Drizzle, Zod 4 schemas in `packages/shared`, design tokens in `packages/theme`.
pnpm 12 workspaces and Turborepo. Every choice and its reason is in
[`docs/decisions/`](docs/decisions/README.md).

## Getting started

Requires Node 24 (`nvm use`), pnpm 12 and Docker.

```sh
pnpm install
cp .env.example .env
pnpm db:up
pnpm dev        # web on http://localhost:3000, API on http://localhost:8787
pnpm check      # every check that must pass before a pull request
```

Everything works without a real key: e-mails are written to the log. When you need one, never write
it in `.env`. Store it in the macOS Keychain, and `pnpm dev` gives it to the API only:

```sh
pnpm exec varlock keychain set RESEND_API_KEY --project product-base --write-to .env.local
pnpm exec varlock load     # checks every variable, hides the secret ones
```

`.env.schema` describes each variable. See [ADR 0008](docs/decisions/0008-varlock.md).

If `pnpm install` fails with `ERR_PNPM_IGNORED_BUILDS`, a new dependency wants to run an install
script. Only packages listed under `allowBuilds` in `pnpm-workspace.yaml` may. Review the package,
then run `pnpm approve-builds`.

## Checks

| Tool                                | What it catches                                                                             | When it runs                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------- |
| Oxfmt                               | Formatting, import order, Tailwind class order                                              | Commit, `check.sh`, CI                |
| Oxlint (type-aware, `--type-check`) | Floating promises, unsafe `any`, a11y, focused tests, type errors                           | Commit, `check.sh`, CI                |
| `tsc --noEmit` per package          | Type errors                                                                                 | `check.sh`, CI                        |
| `check-forbidden.mjs`               | Secrets in clients, skipped or deleted tests, edited migrations, weakened lint or TS config | Commit (staged files), `check.sh`, CI |
| commitlint                          | Conventional Commit messages                                                                | Commit                                |
| Knip                                | Unused files, exports and dependencies                                                      | `check.sh`, CI                        |
| dependency-cruiser                  | Clients importing the API or server packages, cycles                                        | `check.sh`, CI                        |
| React Doctor                        | React correctness, security and accessibility issues                                        | `check.sh`, CI                        |
| Vitest                              | Unit and integration tests (with Postgres)                                                  | `check.sh`, CI                        |
| Playwright                          | End-to-end and acceptance tests                                                             | CI (`pnpm e2e` locally)               |
| size-limit                          | Client JavaScript under 120 kB gzipped                                                      | CI (`pnpm perf` locally)              |
| Lighthouse CI                       | Landing: performance ≥ 0.9, accessibility 1, best practices and SEO ≥ 0.95                  | CI (`pnpm perf` locally)              |
| `pnpm audit`, OSV-Scanner           | Known vulnerabilities in dependencies                                                       | CI                                    |
| gitleaks                            | Secrets anywhere in the git history                                                         | CI                                    |

`scripts/check.sh` runs on push (Lefthook), at the end of every agent turn in cloud sessions (Stop
hook), and as the required `check` job in CI. `git commit --no-verify` skips the hooks, never CI.
`pnpm ci:local` runs the whole CI workflow on this machine with
[Local CI](https://github.com/redwoodjs/local-ci).

## Working with a coding agent

`AGENTS.md` explains the rules and why they exist; the tools enforce them. The three layers
(instruction, tool, repository) are described in
[ADR 0005](docs/decisions/0005-guardrails-in-three-layers.md). Reviews follow `REVIEW.md`.

The repo is equipped for OMP: guardrails and a check gate, described in
[ADR 0007](docs/decisions/0007-omp-guardrails.md).

## Security

API input goes through a Zod schema from `packages/shared`, Drizzle queries are parameterised,
every query on customer data filters by the signed-in account, and the API sets security headers
and restricts CORS to the web origin.

Outside this repository, I use a personal audit skill (`security-audit`): a full audit before each
launch, and an audit scoped to the diff between two release tags between versions. Reports are
written outside the repo and never published while a confirmed vulnerability remains open.

## Releases

`pnpm release` bumps the version, writes `CHANGELOG.md` from Conventional Commits and creates a
local tag with changelogen. It pushes nothing.
