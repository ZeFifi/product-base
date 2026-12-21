# 0006. Public during development, without an open-source licence

- Status: accepted
- Date: 2026-12-21

## Context

The repository shows recruiters how the developer works, and GitHub Actions is free only on public
repos. The products built from it will be sold.

## Decision

The repo is public during development and goes private before launch. It has no open-source
licence: the README says "All rights reserved", so the code can be read but not reused. No secret,
not even a test one, is ever committed.

## Consequences

Anyone can read the code and its history, which is the point. Going private later does not remove
what was already cloned, which is why gitleaks scans the whole history in CI and only test values
appear in the repo.
