# 0008. Secrets in the macOS Keychain, through Varlock

- Status: accepted
- Date: 2026-12-22

## Context

A `.env` file keeps secrets in plain text, where any dependency, test or script running on the
machine can read them. OMP runs without a sandbox ([ADR 0007](0007-omp-guardrails.md)), so its
guardrails do not stop a script that opens the file by itself. The template only uses test values
today, but each product started from it will need real keys (e-mail, payment).

## Decision

[Varlock](https://varlock.dev) resolves the environment of the API when `pnpm dev` starts. Secrets
live in the macOS Keychain, behind Touch ID, and never in a file.

| File           | Committed | Content                                                        |
| -------------- | --------- | -------------------------------------------------------------- |
| `.env.schema`  | yes       | Type, sensitivity and purpose of every variable, never a value |
| `.env.example` | yes       | Test values, copied to `.env`                                  |
| `.env`         | no        | The copy, with local ports if they differ. Never a secret      |
| `.env.local`   | no        | References to the Keychain, such as `keychain(...)`            |

- **Only `pnpm dev` resolves secrets, and only for the API process.** Vite, Turborepo, the build, the
  tests and `scripts/check.sh` never receive them, because each of them runs many dependencies.
- **Varlock hides sensitive values** in redirected output, so a key logged by mistake does not end up
  in an agent's transcript. The guardrails block the commands that print a value (`varlock reveal`,
  `varlock printenv`, `varlock load --format` without `--agent`).
- **Zod still validates what the API reads.** `apps/api/src/env-files.test.ts` fails when the schema,
  the example and the Zod schema disagree, or when a variable named like a secret is not marked
  `@sensitive`.
- **Varlock does not scan commits.** Its scan would need the Keychain, hence Touch ID, at each commit;
  gitleaks already runs there.
- Telemetry is off (`.varlock/config.json`).

## Consequences

- To add a variable: `.env.schema`, `.env.example`, and `apps/api/src/env.ts` if the API reads it.
- The API process still holds the keys in memory. One of its own dependencies could send them away:
  use test-mode or restricted keys in development.
- Varlock protects the keys of the product. SSH keys and the GitHub login of the owner are elsewhere,
  and a script can still reach them.
- `pnpm --filter api start` reads `.env` only: it serves Playwright, which must not use a real key.
- The Keychain exists on macOS only. In CI, variables come from the workflow, without Varlock.
