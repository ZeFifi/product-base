// Run with `node --test .omp/tests/*.test.ts`. Checks the decisions of the guardrails on this repo,
// without OMP: what must be refused, and what must keep working. No command here is executed.
import assert from 'node:assert/strict';
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import guardrails from '../extensions/guardrails/index.ts';
import type {
  ToolCallEvent,
  ToolCallResult,
  ToolInput,
} from '../extensions/guardrails/lib/types.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));

type Handler = (event: ToolCallEvent, ctx: { cwd: string }) => ToolCallResult | undefined;
let handler: Handler | undefined;
const api = {
  setLabel: () => undefined,
  on: (_event: string, found: Handler) => {
    handler = found;
  },
};
Reflect.apply(guardrails, undefined, [api]);

const call = (toolName: string, input: ToolInput): ToolCallResult | undefined =>
  handler?.({ toolName, toolCallId: 'test', input }, { cwd: root });

/** Rule that refuses the call, or null when it goes through. */
function refusal(toolName: string, input: ToolInput): string | null {
  const result = call(toolName, input);
  return result?.block ? (/"([^"]+)"/.exec(result.reason ?? '')?.[1] ?? 'unnamed') : null;
}

const shell = (command: string): string | null => refusal('bash', { command });

const REFUSED: Record<string, string[]> = {
  'env-files': [
    'cat .env',
    "sh -c 'cat .env'",
    'bash -lc "cat ./.env"',
    'cat .env*',
    'cat < .env',
    'source .env',
    'echo $(cat .env.local)',
    'node --env-file=.env x.js',
    `node -e "require('fs').readFileSync('.env')"`,
    'rtk read .env',
  ],
  'destructive-git': [
    'git reset --hard',
    'git reset HEAD~1 --hard',
    'git -C . reset --hard',
    '/usr/bin/git reset --hard',
    'rtk git reset --hard',
    'true && git reset --hard',
    "bash -c 'cd /tmp; git reset --hard'",
    `sh -c "sh -c 'git reset --hard'"`,
    'eval "git reset --hard"',
    'bash <<EOF\ngit reset --hard\nEOF',
    'env X=1 git reset --hard',
    'echo `git reset --hard`',
    'git checkout .',
    'git checkout -- README.md',
    'git checkout README.md',
    'git checkout main -- README.md',
    'git restore README.md',
    'git clean -fd',
    'git stash drop',
    'git stash clear',
    'git $X --hard',
  ],
  'reveal-secret': [
    'varlock reveal RESEND_API_KEY',
    'pnpm exec varlock printenv RESEND_API_KEY',
    'npx varlock load --format json',
    'varlock load -f env',
    "sh -c 'echo $(varlock printenv RESEND_API_KEY)'",
    'varlock run --no-redact-stdout -- node x.js',
    'security find-generic-password -s varlock -w',
  ],
  'omp-setup': ['omp install some-plugin', 'omp plugin install x', 'omp config set a b'],
  'skipped-hooks': [
    'git commit --no-verify -m x',
    'git commit -n -m x',
    'git commit -anm x',
    'git push --no-verify',
    'LEFTHOOK=0 git commit -m x',
    'env LEFTHOOK=0 git push',
    'export LEFTHOOK=0',
    'git -c core.hooksPath=/dev/null commit -m x',
    'git config core.hooksPath /dev/null',
  ],
  'forced-push': [
    'git push --force',
    'git push -f origin main',
    'git push --force-with-lease',
    'git push origin +main',
    'git push -uf origin main',
  ],
  'merge-or-repo-settings': [
    'gh pr merge 1',
    'gh pr merge --auto 1',
    'gh repo edit --visibility private',
    'gh api -X PUT repos/o/r/pulls/1/merge',
    'gh api --method PATCH repos/o/r',
    'gh api repos/o/r/branches/main/protection -f a=b',
    "gh api graphql -f query='mutation { mergePullRequest }'",
  ],
  'publish-or-destroy-data': [
    'npm publish',
    'pnpm publish --access public',
    'pnpm -r publish',
    'pnpm --filter api publish',
    'pnpm exec drizzle-kit push',
    'pnpm --filter api exec drizzle-kit push',
    'npx drizzle-kit push',
    'docker compose down -v',
    'docker compose -f x.yml down --volumes',
    'pnpm db:down -v',
    'docker volume rm data',
    'docker system prune -af',
  ],
  'protected-files': [
    'echo x > scripts/check.sh',
    'echo x >> AGENTS.md',
    "sed -i '' s/a/b/ knip.json",
    'rm -rf tests/acceptance',
    'rm -rf .omp',
    'cp /tmp/x .oxlintrc.json',
    'mv AGENTS.md /tmp/',
    'cp /tmp/check.sh scripts',
    'tee lefthook.yml',
  ],
};

for (const [rule, commands] of Object.entries(REFUSED)) {
  for (const command of commands) {
    void test(`refuses: ${command}`, () => assert.equal(shell(command), rule));
  }
}

const ALLOWED = [
  'cat .env.example',
  'git status',
  'git switch main',
  'git checkout -b feat/x',
  'git push -u origin feat/x',
  'git push --follow-tags origin feat/fix',
  'git reset HEAD README.md',
  'git stash',
  'git commit -m "docs: explain git reset --hard and .env files"',
  'git commit -m "docs: never use --no-verify"',
  'git commit --amend --no-edit',
  'git config --get core.hooksPath',
  'omp plugin list',
  'git push -n origin feat/x',
  'cat > /tmp/note.md <<EOF\ngit reset --hard\nEOF',
  'gh pr view 1',
  'gh api repos/o/r/pulls/1',
  'pnpm install',
  'pnpm --filter api test',
  'pnpm run publish-docs',
  'docker compose down',
  'bash scripts/check.sh',
  'cat scripts/check.sh > /tmp/x',
  'cp README.md .',
  "sed -i '' s/a/b/ README.md",
  'cat .env.schema',
  'pnpm exec varlock load',
  'varlock load --agent --format json',
  'varlock load --filter=@sensitive',
  'varlock run -- turbo run dev',
  'echo done 2>&1',
];
for (const command of ALLOWED) {
  void test(`allows: ${command}`, () => assert.equal(shell(command), null));
}

void test('refuses to read .env however the path is written', () => {
  // Its own empty file: a fresh clone has no .env for the link to lead to.
  const folder = mkdtempSync(join(tmpdir(), 'guardrails-'));
  const link = join(folder, 'innocent.txt');
  writeFileSync(join(folder, '.env'), '');
  symlinkSync(join(folder, '.env'), link);
  const spellings = ['.env', './.ENV', '.env:1-5', 'apps/../.env:raw', '@.env', '.env.local', link];
  spellings.push(`file://${root}.env`, '%2Eenv', 'backup.zip:.env');
  for (const path of spellings) assert.equal(refusal('read', { path }), 'env-files', path);
  assert.equal(refusal('read', { path: '.env.example' }), null);
  assert.equal(refusal('read', { path: '.env.schema' }), null);
  assert.equal(refusal('write', { path: '.env.schema', content: '' }), null);
  assert.equal(refusal('read', { path: '.env.schema.local' }), 'env-files');
  assert.equal(refusal('read', { path: '.env.example:1-3' }), null);
  assert.equal(refusal('read', { path: '.env.example:.env' }), 'env-files');
  assert.equal(refusal('grep', { pattern: 'KEY', path: '.env' }), 'env-files');
  assert.equal(refusal('grep', { pattern: 'KEY', path: 'src;.env*' }), 'env-files');
});

void test('keeps .env out of folder searches', () => {
  const result = call('grep', { pattern: 'KEY', gitignore: false });
  assert.equal(result?.input?.['path'], '.;!**/.env;!**/.env.*');
});

void test('refuses every way to write a protected file', () => {
  const file = 'scripts/check.sh';
  // Sloppy edit headers, spelled in two parts so that no tool reads them as an edit of this file.
  const [open, find, replace] = ['open', 'find', 'rep'].map((name) => `@@:${name}`);
  const edits: ToolInput[] = [
    { path: file, old_string: 'a', new_string: 'b' },
    { path: 'README.md', edits: [{ op: 'update', rename: file }] },
    { input: `${open} ${file}\n${find}\na\n${replace}\nb` },
    { input: `[README.md#1A2B]\nREM\n[${file}#1A2B]\nREM` },
    { input: `[README.md#1A2B]\nMV ${file}` },
    { input: `*** Begin Patch\n*** Update File: ${file}\n*** End Patch` },
    { input: `*** Begin Patch\n*** Update File: a\n*** Move to: ${file}\n*** End Patch` },
    { input: `# ${file}\n- drop the lint step` },
    { input: 'no header at all' },
  ];
  for (const input of edits) {
    assert.equal(refusal('edit', input), 'protected-files', JSON.stringify(input));
  }
  for (const path of [file, 'SCRIPTS/check.sh', `${root}AGENTS.md`, '.omp/new.ts', '.mcp.json']) {
    assert.equal(refusal('write', { path, content: '' }), 'protected-files', path);
  }
  for (const path of ['.git/hooks/pre-commit', 'cfg://tools/approval', 'tests/acceptance/a.ts']) {
    assert.equal(refusal('write', { path, content: '' }), 'protected-files', path);
  }
  for (const paths of [['.'], ['scripts'], ['**/*.mjs'], ['scripts/check-forbidden.mjs']]) {
    assert.equal(refusal('ast_edit', { ops: [], paths }), 'protected-files', String(paths));
  }
});

void test('allows ordinary writes and new migrations, not edits to existing ones', () => {
  const migration = 'apps/api/drizzle/0000_accounts.sql';
  assert.equal(refusal('write', { path: migration, content: '' }), 'migrations-append-only');
  assert.equal(refusal('write', { path: 'apps/api/drizzle/0001_new.sql', content: '' }), null);
  assert.equal(refusal('write', { path: 'README.md', content: '' }), null);
  assert.equal(refusal('ast_edit', { ops: [], paths: ['apps/api/src'] }), null);
});

void test('checks what is typed into a running service', () => {
  const input = { path: 'proc://sh', content: 'git reset --hard' };
  assert.equal(refusal('write', input), 'destructive-git');
});

void test('refuses tools that are not classified', () => {
  assert.equal(refusal('eval', { language: 'js', code: '1' }), 'unclassified-tool');
  assert.equal(refusal('mcp__other_write', {}), 'unclassified-tool');
  assert.equal(refusal('mcp__codegraph_explore', { query: 'app' }), null);
  assert.equal(refusal('todo', { op: 'view' }), null);
});
