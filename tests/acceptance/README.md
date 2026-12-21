# Acceptance tests

These Playwright tests define when a large task is done. They are written before the code of each
large task, and the owner reviews them before committing them.

- Add tests here; never delete or skip one.
- The coding agent cannot edit this folder (deny rule in `.claude/settings.json`, owner in
  `.github/CODEOWNERS`): it makes them pass.
- Name files `*.spec.ts`. `pnpm e2e` runs them with the end-to-end tests.
