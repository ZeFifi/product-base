# 0007. Guardrails for OMP, enforced by code

- Status: accepted
- Date: 2026-12-22

## Context

OMP (Oh My Pi, checked against version 19.8.9) writes much of the code here. It runs with the
owner's rights, approves every tool call by default (`yolo`), has no sandbox of its own and does not
ask whether a project is trusted: it runs whatever `.omp/` contains. [ADR 0005](0005-guardrails-in-three-layers.md)
describes the layers that do not depend on the agent. This one adds what OMP itself must refuse.

## Decision

Two extensions live in the repo, so every product started from it gets them. Two more belong in the
owner's home folder, because they protect the owner and not one project. They are versioned in
`.omp/global/` and installed by hand.

| Guardrail                                                        | Where                                                   | Why                                                                                          |
| ---------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `.env` files cannot be read, `.env.example` can                  | `guardrails`, and the sandbox                           | A key read once ends up in a transcript, a log or a commit                                   |
| Git commands that discard work, forced pushes                    | `guardrails`                                            | Uncommitted work and remote history cannot be recovered                                      |
| Merging, changing repo settings                                  | `guardrails`; branch protection is the real lock        | OMP acts with the owner's GitHub account                                                     |
| Publishing, dropping volumes, `drizzle-kit push`                 | `guardrails`                                            | None of these can be undone                                                                  |
| Files that decide what passes, migrations already on `main`      | `guardrails` for OMP's tools, the sandbox for the shell | An agent must not turn a build green by weakening its checks                                 |
| Files that make an agent load code or MCP servers (`.mcp.json`…) | Same                                                    | Written by the agent, they would run outside the sandbox at the next start                   |
| Tools that are not listed in `guardrails.json`                   | `guardrails`                                            | A new OMP version or MCP server must not open an unwatched path                              |
| `scripts/check.sh` runs when the agent wants to stop             | `check-gate`                                            | "Done" has to mean that the checks pass                                                      |
| Credentials of the home folder                                   | `home-secrets` (global)                                 | They open every account, whatever the project                                                |
| Files, network and environment of every shell command            | `sandbox` (global)                                      | A trapped dependency runs with the owner's rights; no text filter can see what a script does |

The lists are in `.omp/extensions/guardrails/guardrails.json`, and the sandbox reads the same file.
Run `node --test .omp/tests/*.test.ts` after changing them.

**The sandbox** uses Anthropic's `sandbox-runtime` (Seatbelt on macOS), like the `sandbox` example of
Pi. Commands write only in the project and the temporary folders, reach only npm, GitHub and the
listed local ports, and receive a short list of environment variables instead of the whole shell
environment. When it cannot start, the command is refused. In this repo the shell is also refused
when the sandbox is not installed (`requireSandbox`). Denying `~/Library/Keychains` matters: without
it, a sandboxed command can still ask macOS for the GitHub token.

**The check gate** uses OMP's `session_stop` event. OMP stops waiting for a handler after 30 seconds
and lets the agent stop, so past 25 seconds the checks go on in the background and their failure
starts a new turn. After three failures in a row the agent stops, with a message saying the work is
not done. `OMP_CHECK_GATE=off omp` turns it off for a session of exploration.

**Tools turned off** in `.omp/config.yml`, because they act outside the sandbox: `eval`
(with its browser and desktop control), `debug`, `github`, `gitlab`, `security_scan`, image
generation, and `lsp`, which would run the TypeScript server from `node_modules`.

**Two commands.** `/review` gives the diff and `REVIEW.md` to an agent that has not seen the author's
conversation, and a second agent verifies its findings. `/prompt-audit` looks for instructions that a
newer model no longer needs, and changes nothing.

### Installing the global part

From the root of this repo, and again after any change to `.omp/global/` or to
`.omp/extensions/guardrails/lib/`:

```sh
S=~/.omp/agent/extensions/personal-guardrails
mkdir -p "$S" && cp -R .omp/global/personal-guardrails/. .omp/extensions/guardrails/lib "$S/"
(cd "$S" && npm ci --ignore-scripts)
```

This replaces `config.json`: keep your own `projects` and `disabledIn` entries when updating. A
project whose `.env` differs from `.env.example` needs an entry, since the sandbox cannot read
`.env`:

```json
"projects": {
  "~/code/my-product": {
    "allowLocalPorts": [5433],
    "env": { "DATABASE_URL": "postgres://app:app@localhost:5433/app" }
  }
}
```

### Rules that no code can enforce

- **Read `.omp/` before starting OMP in a repo that is not yours**, along with `.mcp.json`,
  `.claude/`, `.agents/` and `.codex/`. OMP has no notion of a trusted project. To look around
  safely, load only the global guardrails and the known MCP servers:

  ```sh
  G=~/.omp/agent/extensions/personal-guardrails
  omp --trusted-extension "$G/home-secrets.ts" --trusted-extension "$G/sandbox.ts" --only-mcp codegraph
  ```

- **Read a plugin before installing it.** It runs with your rights, and OMP has no setting that
  restricts installation. The agent cannot install one: the sandbox does not let it write in
  `~/.omp`.
- **Review what has been approved for good.** OMP keeps it in `tools.approval` and `bash.patterns`
  (`omp config get tools.approval`), and in `~/.omp/agent/approval-cache.db`, which
  `/forget-approvals` empties. The guardrails run before approvals, so an "always allow" never
  overrides them.
- **Give MCP servers the smallest scope that works.** They run outside the sandbox. In this repo, only
  the servers listed in `guardrails.json` can be called.

## Consequences

What the owner now does himself, because the sandbox refuses it: Docker, `gh`, pushing, installing
dependencies (the install rewrites Git hooks), Playwright, starting a server, `rex`, and switching to
a branch where a protected file differs.

What remains open:

- Reading a command as text has limits. A script or a variable can still hide `git reset --hard`; the
  sandbox stops secrets, files and network, not Git commands inside the project.
- OMP's own `read` and `web_search` tools reach any website, since they run outside the sandbox.
- A sandboxed command can send project code to any GitHub repository it has a token for. The owner's
  tokens are out of its reach.
- Outside this repo, `eval` stays available and is not sandboxed. Only paths written in its code are
  checked.
- OMP reads `.omp/` only from the folder it starts in. The global extension refuses every tool when
  OMP starts in a subfolder of a repo that has guardrails.

Revisit this when OMP gets a sandbox or a trust prompt, or when an update changes its tools: a new
tool is refused until it is classified.
