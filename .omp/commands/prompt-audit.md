---
description: Audit AGENTS.md and the project skills, and propose changes without making any
argument-hint: '[file or folder]'
---

Audit the instructions given to coding agents in this repository: `$ARGUMENTS` if given, otherwise
`AGENTS.md` and every `SKILL.md` under `.claude/skills/`, `.agents/skills/` and `.omp/skills/`.
Instructions written for an older model can mislead a newer one, so judge each sentence on whether
today's model still needs it.

Flag what matches one of these criteria:

- A tour of the folders or a description of the stack: the agent reads the code for that.
- Capitals used for emphasis, or calls to "think hard": they make a recent model over-apply the rule.
- A step-by-step procedure where stating the goal and its constraints is enough. A skill whose
  purpose is a procedure may keep the steps whose order matters.
- Something a tool already checks. Look in `scripts/`, `.oxlintrc.json`, `.dependency-cruiser.cjs`,
  `lefthook.yml` and `.omp/extensions/guardrails/guardrails.json` before deciding.
- A rule that does not say why it exists.
- A rule that must never be broken but that no code enforces. Name the check that should exist.
- Two instructions that contradict each other, or one that the code contradicts.

Change no file. Answer with a table (file and line, criterion, what to do), followed by the proposed
diff. If an instruction is fine, leave it out. Finish with the rules that have no blocking check
behind them.
