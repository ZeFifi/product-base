# Decisions

One short file per decision (ADR), from [`0000-template.md`](0000-template.md).

| ADR                                                  | Decision                                                  |
| ---------------------------------------------------- | --------------------------------------------------------- |
| [0001](0001-tanstack-start-and-separate-hono-api.md) | TanStack Start for the web, a separate Hono API           |
| [0002](0002-local-first.md)                          | Local first: no staging, no preview                       |
| [0003](0003-oxc-toolchain.md)                        | The Oxc toolchain, with `tsc` kept until compared         |
| [0004](0004-one-workflow-local-and-github.md)        | One workflow, run locally and on GitHub                   |
| [0005](0005-guardrails-in-three-layers.md)           | Guardrails for the coding agent, in three layers          |
| [0006](0006-public-repo-without-open-license.md)     | Public during development, without an open-source licence |
| [0007](0007-omp-guardrails.md)                       | Guardrails for OMP, enforced by code                      |
| [0008](0008-varlock.md)                              | Secrets in the macOS Keychain, through Varlock            |

## Stack

| Topic           | Choice                                                                                                                                  | Why                                                                                                                                                                                                              |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo        | pnpm workspaces (pnpm 12) + Turborepo                                                                                                   | The standard for JS monorepos, with task caching                                                                                                                                                                 |
| Runtime         | Node 24 LTS, pinned by `.nvmrc`, `engines` and `packageManager`                                                                         | Same versions on the laptop, in cloud sessions and in CI. Vitest 5 and pnpm 12 need Node 22.12 or later                                                                                                          |
| Front           | TanStack Start on Vite, in `apps/web`                                                                                                   | Server rendering set per route: on for the landing and "alternative to" pages, `ssr: false` for app routes behind a login. Same toolchain as Vitest, Tailwind and Oxc                                            |
| Back            | Hono, in `apps/api`, separate from the front                                                                                            | Mobile, an embedded widget or an extension will need the same API. Start's server functions are not an API                                                                                                       |
| Contract        | Zod schemas in `packages/shared`, parsed at runtime on both sides                                                                       | Type inference does not validate a request that crossed the network                                                                                                                                              |
| Style           | Tailwind CSS v4, theme in CSS (`@theme`) in `packages/theme/theme.css`                                                                  | The same tokens will serve mobile (NativeWind 5 or Uniwind, chosen when there is a mobile app)                                                                                                                   |
| Database        | Postgres 17 locally through Docker Compose, Drizzle ORM                                                                                 | Local first                                                                                                                                                                                                      |
| E-mail          | Resend. Without a key, the e-mail is written to the log instead of sent                                                                 | Nothing leaves the machine by accident                                                                                                                                                                           |
| Lint and format | Oxlint with typed rules (tsgolint) and `--type-check`; Oxfmt with import and Tailwind class sorting                                     | Typed lint catches forgotten `await`s and unhandled promises, common in agent-written code; Biome covers this only in part. Oxfmt is in beta but matches Prettier's output, so going back would reformat nothing |
| Types           | Strict TypeScript, with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `erasableSyntaxOnly`; `tsc --noEmit` kept per package | Both run until `--type-check` is shown to report exactly the same errors                                                                                                                                         |
| API execution   | Node with native type stripping (`node src/index.ts`)                                                                                   | No build step for the API, hence `allowImportingTsExtensions` and `.ts` relative imports                                                                                                                         |
| Tests           | Vitest (unit, integration); Playwright (end-to-end and acceptance)                                                                      |                                                                                                                                                                                                                  |
| Versions        | Tags and changelog generated from Conventional Commits (changelogen)                                                                    | Tags also scope a security audit to the diff between two versions                                                                                                                                                |
| Decisions       | `docs/decisions/`, one short file per decision                                                                                          | Keeps the why of each choice, for the agent and for recruiters                                                                                                                                                   |
| Licence         | No open licence; the README says "All rights reserved"                                                                                  | The code stays readable without being reusable, since the products will be sold                                                                                                                                  |

## Decided when authentication arrives

The template has no authentication yet, because the library is not chosen. When it arrives:

- Session cookies are `httpOnly`, `Secure` and `SameSite`.
- A rate limit protects sign-in, sign-up and expensive routes.
- Every query on customer data filters by the signed-in account (see `AGENTS.md`).
