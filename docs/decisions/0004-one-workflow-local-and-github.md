# 0004. One workflow, run locally and on GitHub

- Status: accepted
- Date: 2026-12-21

## Context

GitHub Actions is free on a public repo with standard runners, but there are no minutes left for a
private one. The same checks must still gate every merge.

## Decision

A single workflow, `.github/workflows/ci.yml`, runs on GitHub for pull requests and on this machine
with Local CI (`pnpm ci:local`). Branch protection requires the `check` job by name, pinned to the
GitHub Actions app, and applies to admins too: a commit status can be set by anyone with write
access, including an agent pushing as the owner, so only a status from GitHub Actions counts. On
the free plan, a private repo has no branch protection: there, the workflow runs weekly and on
demand, and merges happen only after `pnpm ci:local` passes.

## Consequences

There is one definition of "green". While the repo is public, protection is enforced by GitHub;
once private, it relies on discipline and the weekly run, which is weaker and is accepted until
the product earns enough to pay for a plan.
