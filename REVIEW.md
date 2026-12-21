# REVIEW.md

Instructions for reviewing a pull request in this repository.

## What counts as a failure

In this repo, a failure means that a customer can see or change another customer's data, or that
a payment or a plan limit can be bypassed. Such a finding is always **Important**, whatever its
size.

## How to report

- Every claim about behaviour cites a file and a line (`apps/api/src/app.ts:42`).
- If a bug belongs to a recurring pattern, say so and list every occurrence, so that each one gets
  fixed, not only the first.
- At most five style remarks. Leave the rest out.

## What to check every time

- Every route that reads customer data filters by the signed-in account, and has a test calling it
  as another account.
- No server value (database URL, API key, anything named `SECRET`) in `apps/web` or `apps/mobile`.

## What to ignore

Lockfiles, generated code (`routeTree.gen.ts`, `apps/api/drizzle/meta/`), and anything CI already
checks: format, lint, types, unused code, architecture rules, bundle size.
