# 0003. The Oxc toolchain, with `tsc` kept until compared

- Status: accepted
- Date: 2026-12-21

## Context

Code written by an agent often forgets an `await` or leaves a promise unhandled. Catching that
needs type-aware lint rules. Biome covers only part of them.

## Decision

Oxlint lints with type information (`--type-aware`, through tsgolint) and reports TypeScript errors
(`--type-check`). Oxfmt formats, sorts imports and sorts Tailwind classes. TypeScript runs in strict
mode with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `erasableSyntaxOnly`. We
also keep `tsc --noEmit` per package until we have checked that `--type-check` reports exactly the
same errors.

## Consequences

Lint and format are fast enough to run on every commit and every agent turn. Oxfmt is in beta,
but it produces Prettier's output, so switching back would reformat nothing. Running both type
checkers costs a few seconds; we drop `tsc` once the comparison is done.
