# 0007. Guardrails for OMP, enforced by code

- Status: accepted
- Date: 2026-12-22

## Context

OMP (Oh My Pi, checked against version 19.8.9) writes much of the code here. It runs with the
owner's rights, approves every tool call by default (`yolo`), has no sandbox of its own and does not
ask whether a project is trusted: it runs whatever `.omp/` contains. [ADR 0005](0005-guardrails-in-three-layers.md)
describes the layers that do not depend on the agent. This one adds what OMP itself must refuse.

## Decision

Two extensions live in the repo, so every product started from it gets them. A third one belongs in
the owner's home folder, because it protects the owner and not one project. It is versioned in
`.omp/global/` and installed by hand. The repo works without it.

| Guardrail                                                            | Where                                            | Why                                                                |
| -------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------ |
| `.env` files cannot be read, except `.env.example` and `.env.schema` | `guardrails`                                     | A key read once ends up in a transcript, a log or a commit         |
| Git commands that discard work, forced pushes                        | `guardrails`                                     | Uncommitted work and remote history cannot be recovered            |
| Skipping the Git hooks (`--no-verify`, `LEFTHOOK=0`…)                | `guardrails`                                     | The hooks are the last check before a public push                  |
| Merging, changing repo settings                                      | `guardrails`; branch protection is the real lock | OMP acts with the owner's GitHub account                           |
| Publishing, dropping volumes, `drizzle-kit push`                     | `guardrails`                                     | None of these can be undone                                        |
| Files that decide what passes, migrations already on `main`          | `guardrails`                                     | An agent must not turn a build green by weakening its checks       |
| Files that make an agent load code or MCP servers (`.mcp.json`…)     | `guardrails`                                     | Written by the agent, they would run at the next start             |
| Installing an OMP plugin, changing OMP's settings                    | `guardrails`                                     | A plugin runs with the owner's rights, so the owner reads it first |
| Tools that are not listed in `guardrails.json`                       | `guardrails`                                     | A new OMP version or MCP server must not open an unwatched path    |
| `scripts/check.sh` runs when the agent wants to stop                 | `check-gate`                                     | "Done" has to mean that the checks pass                            |
| Credentials of the home folder                                       | `home-secrets` (global)                          | They open every account, whatever the project                      |

The lists are in `.omp/extensions/guardrails/guardrails.json`. Run `node --test .omp/tests/*.test.ts`
after changing them.

**The check gate** uses OMP's `session_stop` event. OMP stops waiting for a handler after 30 seconds
and lets the agent stop, so past 25 seconds the checks go on in the background and their failure
starts a new turn. After three failures in a row the agent stops, with a message saying the work is
not done. When nvm is installed, the checks run with the Node version of `.nvmrc`, whatever version
OMP was started with. `OMP_CHECK_GATE=off omp` turns it off for a session of exploration.

**Tools turned off** in `.omp/config.yml`, because the guardrails cannot read what they do: `eval`
(with its browser and desktop control), `debug`, `github`, `gitlab`, `security_scan`, image
generation, and `lsp`, whose renames write files.

**Two commands.** `/review` gives the diff and `REVIEW.md` to an agent that has not seen the author's
conversation, and a second agent verifies its findings. `/prompt-audit` looks for instructions that a
newer model no longer needs, and changes nothing.

### No sandbox

A sandbox built on Anthropic's `sandbox-runtime` was written and tested, then removed by the owner.
It blocked Docker, `gh`, pushing, installing dependencies, Playwright and local servers, and OMP does
not provide one itself. The code is in the history of this decision's branch.

Without it, a guardrail reads the text of a call and nothing more. A dependency, a test or a script
runs with the owner's rights: it can read `.env` and the home folder, write anywhere and reach any
server. What limits that risk:

- pnpm waits three days before installing a new version and runs no install script except Lefthook's
  (`pnpm-workspace.yaml`);
- `pnpm audit` and OSV-Scanner look for known vulnerabilities in CI;
- everything runs locally with test values, so this repo's `.env` opens nothing. Real keys go in the
  macOS Keychain ([ADR 0008](0008-varlock.md)).

### Installing the global part

From the root of this repo, and again after any change to `.omp/global/` or to
`.omp/extensions/guardrails/lib/`:

```sh
S=~/.omp/agent/extensions/personal-guardrails
mkdir -p "$S" && cp -R .omp/global/personal-guardrails/. .omp/extensions/guardrails/lib "$S/"
```

### Rules that no code can enforce

- **Read `.omp/` before starting OMP in a repo that is not yours**, along with `.mcp.json`,
  `.claude/`, `.agents/` and `.codex/`. OMP has no notion of a trusted project. To look around
  safely, load only the global guardrail and the known MCP servers:

  ```sh
  G=~/.omp/agent/extensions/personal-guardrails
  omp --trusted-extension "$G/home-secrets.ts" --only-mcp codegraph
  ```

- **Read a plugin before installing it.** The agent cannot install one here, but OMP has no setting
  that restricts what the owner installs.
- **Review what has been approved for good.** OMP keeps it in `tools.approval` and `bash.patterns`
  (`omp config get tools.approval`), and in `~/.omp/agent/approval-cache.db`, which
  `/forget-approvals` empties. The guardrails run before approvals, so an "always allow" never
  overrides them.
- **Give MCP servers the smallest scope that works.** In this repo, only the servers listed in
  `guardrails.json` can be called.

## Consequences

What remains open:

- A script or a variable can hide `git reset --hard`, a read of `.env` or a write to a protected
  file. The Git hooks, the CI and branch protection catch a weakened check, not a leaked key or lost
  work.
- OMP's own `read` and `web_search` tools, and the shell, reach any website.
- Outside this repo, `eval` stays available. Only paths written in its code are checked.
- OMP reads `.omp/` only from the folder it starts in. The global extension refuses every tool when
  OMP starts in a subfolder of a repo that has guardrails.

Revisit this when OMP gets a sandbox or a trust prompt, when real customer data or production keys
reach this machine, or when an update changes OMP's tools: a new tool is refused until it is
classified.
