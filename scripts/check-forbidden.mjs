#!/usr/bin/env node
// Fails when a change breaks a protected pattern, whoever or whatever made it.
// Each failure names its rule and the AGENTS.md section that explains it.
//
//   node scripts/check-forbidden.mjs            compare the working tree with BASE_REF (default origin/main)
//   node scripts/check-forbidden.mjs --staged   check the staged files against HEAD (pre-commit)
//
// Plain Node, no dependencies: it must run before `pnpm install`.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const STAGED = process.argv.includes('--staged');
const BASE_REF = process.env.BASE_REF || 'origin/main';

const SECTION = {
  protected: 'AGENTS.md, "Protected patterns"',
  tests: 'AGENTS.md, "Tests"',
};

const failures = [];
const fail = (rule, where, message, section) => failures.push({ rule, where, message, section });

function git(...args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

const lines = (output) => (output ?? '').split('\n').filter(Boolean);

// --- What to compare -------------------------------------------------------

/** The commit to compare with, or null when there is no common history. */
function resolveBase() {
  if (STAGED) return git('rev-parse', '--verify', '--quiet', 'HEAD')?.trim() || null;
  return git('merge-base', BASE_REF, 'HEAD')?.trim() || null;
}

const base = resolveBase();

/** Current content of a file: the index with --staged, the disk otherwise. */
function readCurrent(path) {
  if (STAGED) return git('show', `:${path}`);
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

const readBase = (path) => (base ? git('show', `${base}:${path}`) : null);

/** Files to scan for content rules: staged files, or every tracked and untracked file. */
function filesToScan() {
  if (STAGED) return lines(git('diff', '--cached', '--name-only', '--diff-filter=ACMR'));
  return lines(git('ls-files', '--cached', '--others', '--exclude-standard')).filter(existsSync);
}

/** Changes since the base: [{ status, from, to }], renames detected. */
function changesSinceBase() {
  const args = STAGED
    ? ['diff', '--cached', '--name-status', '-M']
    : ['diff', '--name-status', '-M', base];
  return lines(git(...args)).map((line) => {
    const [status, from, to] = line.split('\t');
    return { status: status[0], from, to: to ?? from };
  });
}

// --- Rules -----------------------------------------------------------------

const isTestFile = (path) =>
  /\.(test|spec)\.[cm]?[jt]sx?$/.test(path) || /^tests\/.+\.[cm]?[jt]sx?$/.test(path);
const isClientFile = (path) => /^apps\/(web|mobile)\//.test(path);
const isMigration = (path) => /^apps\/api\/drizzle\/[^/]+\.sql$/.test(path);

const SERVER_SECRETS = [
  { pattern: /\b(DATABASE_URL|RESEND_API_KEY)\b/, what: 'server variable' },
  { pattern: /\b[A-Z0-9_]*SECRET[A-Z0-9_]*\b/, what: 'server variable' },
  { pattern: /\b(sk_live_|sk_test_|whsec_)[A-Za-z0-9]{8,}/, what: 'API key' },
  { pattern: /\bre_(?=[A-Za-z0-9_]*[A-Z0-9])[A-Za-z0-9_]{20,}/, what: 'Resend API key' },
];

// Focused or disabled tests: .only, .skip, .skipIf, .fixme (with any chain), fdescribe, fit, xit…
const FOCUSED_OR_DISABLED = [
  /\b(?:describe|it|test|suite|bench)(?:\.\w+)*\.(?:only|skip|skipIf|fixme)\b/,
  /\b(?:fdescribe|fit|ftest|xdescribe|xit|xtest)\s*\(/,
];

function scanContent(path) {
  const content = readCurrent(path);
  if (content === null || content.includes('\u0000')) return;
  const client = isClientFile(path);
  const test = isTestFile(path);
  if (!client && !test) return;

  content.split('\n').forEach((line, index) => {
    const where = `${path}:${index + 1}`;
    if (client) {
      for (const { pattern, what } of SERVER_SECRETS) {
        const match = line.match(pattern);
        if (match) {
          fail(
            'secret-in-client',
            where,
            `${what} "${match[0].slice(0, 12)}" in client code: clients are public, keep it in apps/api.`,
            SECTION.protected,
          );
        }
      }
    }
    if (test) {
      for (const pattern of FOCUSED_OR_DISABLED) {
        const match = line.match(pattern);
        if (match) {
          fail(
            'focused-or-disabled-test',
            where,
            `"${match[0]}" focuses or disables a test. If the test looks wrong, stop and explain why.`,
            SECTION.tests,
          );
        }
      }
    }
  });
}

function checkChanges(changes) {
  for (const { status, from, to } of changes) {
    // Rule 3: a test that existed on the base is gone.
    if (isTestFile(from) && (status === 'D' || (status === 'R' && !isTestFile(to)))) {
      fail('deleted-test', from, 'test file deleted compared with the base branch.', SECTION.tests);
    }
    // Rule 4: a migration that existed on the base changed. Adding one is fine.
    // A mode-only change (same content) does not count.
    if (isMigration(from) && ['M', 'D', 'R', 'T'].includes(status)) {
      if (status === 'M' && readCurrent(from) === readBase(from)) continue;
      const verb = { M: 'modified', D: 'deleted', R: 'renamed', T: 'modified' }[status];
      fail(
        'migration-changed',
        from,
        `migration ${verb}: migrations on main are append-only, write a new one instead.`,
        SECTION.protected,
      );
    }
  }
}

const stripJsonComments = (text) =>
  text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, string) => string ?? '');

function parseJson(text, path) {
  try {
    return JSON.parse(stripJsonComments(text));
  } catch {
    fail('unreadable-config', path, 'could not parse the file.', SECTION.protected);
    return null;
  }
}

const levelOf = (value) => (Array.isArray(value) ? value[0] : value);
const isError = (value) => ['error', 'deny', 2].includes(levelOf(value));

// Rule 5: a lint rule or category at "error" on the base is not anymore.
function checkLintConfig() {
  const path = '.oxlintrc.json';
  const baseText = readBase(path);
  if (baseText === null) return;
  const current = readCurrent(path);
  if (current === null) {
    fail('lint-weakened', path, 'the lint config was deleted.', SECTION.protected);
    return;
  }
  const before = parseJson(baseText, path);
  const after = parseJson(current, path);
  if (!before || !after) return;

  const weakened = (what, name) =>
    fail(
      'lint-weakened',
      path,
      `${what} "${name}" was "error" on the base branch and no longer is.`,
      SECTION.protected,
    );

  for (const [name, value] of Object.entries(before.rules ?? {})) {
    if (isError(value) && !isError(after.rules?.[name])) weakened('rule', name);
  }
  for (const [name, value] of Object.entries(before.categories ?? {})) {
    if (isError(value) && !isError(after.categories?.[name])) weakened('category', name);
  }
  for (const option of ['typeAware', 'typeCheck']) {
    if (before.options?.[option] === true && after.options?.[option] !== true) {
      fail(
        'lint-weakened',
        path,
        `options.${option} was true on the base branch.`,
        SECTION.protected,
      );
    }
  }
  const baseOverrides = new Set((before.overrides ?? []).map((o) => JSON.stringify(o)));
  for (const override of after.overrides ?? []) {
    if (baseOverrides.has(JSON.stringify(override))) continue;
    for (const [name, value] of Object.entries(override.rules ?? {})) {
      if (isError(before.rules?.[name]) && !isError(value)) {
        weakened(`rule (in an override for ${override.files})`, name);
      }
    }
  }
}

// Rule 6: strict TypeScript options stay true, in the base config and in every package.
const STRICT_OPTIONS = ['strict', 'noUncheckedIndexedAccess', 'exactOptionalPropertyTypes'];

function checkTsConfigs(paths) {
  for (const path of paths.filter((p) => /(^|\/)tsconfig[^/]*\.json$/.test(p))) {
    const text = readCurrent(path);
    if (text === null) continue;
    const options = parseJson(text, path)?.compilerOptions ?? {};
    for (const option of STRICT_OPTIONS) {
      const required = path === 'tsconfig.base.json';
      if (
        (required && options[option] !== true) ||
        (option in options && options[option] !== true)
      ) {
        fail(
          'typescript-weakened',
          path,
          `compilerOptions.${option} must be true. Fix the code, not the config.`,
          SECTION.protected,
        );
      }
    }
  }
}

// --- Run -------------------------------------------------------------------

const scanned = filesToScan();
for (const path of scanned) scanContent(path);

const tsconfigs = STAGED ? scanned : [...new Set(['tsconfig.base.json', ...scanned])];
checkTsConfigs(tsconfigs);

if (base) {
  checkChanges(changesSinceBase());
  checkLintConfig();
} else if (STAGED) {
  console.warn('check-forbidden: no HEAD yet, skipping deleted tests, migrations and lint config.');
} else {
  console.warn(
    `check-forbidden: no common history with ${BASE_REF}, skipping deleted tests, migrations and lint config.`,
  );
}

if (failures.length === 0) {
  console.warn(`check-forbidden: OK (${STAGED ? 'staged files' : `base ${BASE_REF}`})`);
  process.exit(0);
}

console.error(`check-forbidden: ${failures.length} problem(s)\n`);
for (const { rule, where, message, section } of failures) {
  console.error(`  ✗ [${rule}] ${where}\n    ${message}\n    See ${section}.\n`);
}
process.exit(1);
