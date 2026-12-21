# 0005. Guardrails for the coding agent, in three layers

- Status: accepted
- Date: 2026-12-21

## Context

A coding agent writes much of the code. A rules file is only advice: the agent can misread it,
forget it or route around it. A rule that must never be broken has to be enforced by a tool.

## Decision

Three layers, each catching what the previous one lets through:

1. **Instruction**: `AGENTS.md` explains each rule and why it exists, so the agent rarely tries.
2. **Tool**: `.claude/settings.json` denies reading `.env` files, irreversible commands and edits
   to the files that define the checks; a Stop hook runs `scripts/check.sh` in cloud sessions and
   sends the agent back while it fails; Lefthook runs checks on commit and push.
3. **Repository**: the `check` job, required by branch protection, reruns everything. It is the
   only layer that cannot be skipped (`--no-verify` skips Lefthook, not CI).

## Consequences

Claude Projects threads do not load the repo's deny rules or hooks, so work done there is guarded
by layer 3 only. Run `/doctor prompt-audit` on `AGENTS.md` and the skills after every model
change, since a new model may read the same instructions differently.
