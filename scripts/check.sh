#!/usr/bin/env bash
# Every check that must pass before a pull request. Runs on a Mac, in a Claude
# Code cloud session, in GitHub Actions and in Local CI, from a fresh clone.
# It runs every check even when one fails, then lists the failures.
# Playwright, Lighthouse, size-limit, gitleaks, OSV-Scanner and `pnpm audit`
# run in CI only: this script must stay fast.
set -uo pipefail
cd "$(dirname "$0")/.."

# No keyboard: in a terminal, React Doctor ends with a menu, which the pre-push hook hides and
# waits on forever.
exec < /dev/null

export BASE_REF="${BASE_REF:-origin/main}"

# --- Dependencies: install only when missing ---------------------------------
if [ ! -d node_modules ]; then
  echo "▶ pnpm install --frozen-lockfile"
  pnpm install --frozen-lockfile || exit 1
fi

# --- Postgres: start it only when nothing answers on DATABASE_URL ------------
# Read DATABASE_URL from the environment, then .env, then .env.example (test values).
env_value() { grep -E "^$1=" "$2" 2>/dev/null | tail -n 1 | cut -d= -f2-; }
if [ -z "${DATABASE_URL:-}" ]; then
  DATABASE_URL="$(env_value DATABASE_URL .env)"
  DATABASE_URL="${DATABASE_URL:-$(env_value DATABASE_URL .env.example)}"
fi
export DATABASE_URL

db_answers() {
  node -e '
    const url = new URL(process.argv[1]);
    const socket = require("node:net").connect(Number(url.port || 5432), url.hostname);
    socket.setTimeout(1000);
    socket.on("connect", () => process.exit(0));
    socket.on("error", () => process.exit(1));
    socket.on("timeout", () => process.exit(1));
  ' "$DATABASE_URL"
}

if ! db_answers; then
  echo "▶ Postgres is not answering on DATABASE_URL: starting it"
  if docker info > /dev/null 2>&1; then
    POSTGRES_PORT="$(node -p 'new URL(process.argv[1]).port || 5432' "$DATABASE_URL")" \
      docker compose up -d --wait postgres
  else
    service postgresql start
  fi
  for _ in $(seq 1 30); do db_answers && break; sleep 1; done
fi

# --- Checks -----------------------------------------------------------------
failed=()
run() {
  local name="$1"
  shift
  echo
  echo "━━━ $name ━━━"
  if "$@"; then
    echo "✓ $name"
  else
    echo "✗ $name"
    failed+=("$name")
  fi
}

run "build" pnpm exec turbo run build --output-logs=errors-only
run "format (oxfmt)" pnpm exec oxfmt --check
run "lint (oxlint, type-aware)" pnpm exec oxlint --type-aware --type-check
run "typecheck (tsc per package)" pnpm exec turbo run typecheck --output-logs=errors-only
run "forbidden patterns" node scripts/check-forbidden.mjs
run "omp guardrails" node --test --test-reporter=dot .omp/tests/guardrails.test.ts
run "unused code (knip)" pnpm exec knip
run "architecture (dependency-cruiser)" pnpm exec depcruise apps packages tests --config .dependency-cruiser.cjs --output-type err-long
run "react doctor" pnpm exec react-doctor --project web --blocking error --no-score --no-supply-chain --no-dead-code
run "unit and integration tests (vitest)" pnpm exec turbo run test --output-logs=errors-only

echo
if [ ${#failed[@]} -eq 0 ]; then
  echo "All checks passed."
  exit 0
fi
echo "Failed checks:"
printf '  - %s\n' "${failed[@]}"
exit 1
