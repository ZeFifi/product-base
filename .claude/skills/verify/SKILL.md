---
name: verify
description: Use before saying a change works. Proves it by running the real product from a fresh clone, headless, with test data, then exercising the change and a case that must be refused.
---

# Verify a change by running the product

Passing tests is not the proof. Run the product the way a user would, from a fresh clone, and show
what happened. Everything here is headless and uses the test values from `.env.example`.

## 1. Start from a fresh clone

```sh
git clone "$(git rev-parse --show-toplevel)" /tmp/verify && cd /tmp/verify
git checkout <your-branch>
pnpm install --frozen-lockfile
cp .env.example .env
```

If port 5432 is taken, set the same free port in `POSTGRES_PORT` and in `DATABASE_URL` in `.env`.

## 2. Database, build, servers

```sh
pnpm db:up                                  # Postgres 17, waits for the healthcheck
pnpm --filter api db:migrate                # applies apps/api/drizzle/*.sql
pnpm build
pnpm --filter api start > /tmp/api.log 2>&1 &
PORT=3000 pnpm --filter web start > /tmp/web.log 2>&1 &
sleep 3
curl -fsS http://localhost:8787/health      # {"status":"ok",...}
curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost:3000/   # 200
```

In a cloud session without Docker, `pnpm db:up` fails: run `service postgresql start` instead.

## 3. Exercise the change

- Call every route or page the change touches, with `curl -i` for the API and Playwright for the
  web (`pnpm exec playwright screenshot --full-page http://localhost:3000/<page> /tmp/page.png`).
- Try at least one case that must be refused: another account's data, a missing or invalid field,
  an unsigned webhook, a plan limit, an origin that is not `WEB_ORIGIN`. Expect a 4xx with the
  shared error format, never a 500 and never the data.

  ```sh
  curl -i -H 'Origin: https://evil.example' http://localhost:8787/health   # no access-control-allow-origin
  curl -i http://localhost:8787/does-not-exist                              # 404 {"error":{...}}
  ```

## 4. Show the proof

Paste the commands and their output: HTTP status lines, response bodies, the path of each
screenshot. Then stop the servers (`kill %1 %2`), run `pnpm db:down` and delete `/tmp/verify`.
