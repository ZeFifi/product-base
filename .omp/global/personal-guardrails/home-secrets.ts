// Keeps every OMP tool away from the credentials of the home folder, in every project. It reads the
// paths a call names: a script that opens such a file by itself is not seen.
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

import { readPersonalConfig } from './config.ts';
import { canonical, isWithin, pathReadings, projectRoot } from './lib/paths.ts';
import { readConfig } from './lib/protection.ts';
import { readCommands } from './lib/shell.ts';
import { allStrings, editTargets, searchRoots, textArgument } from './lib/targets.ts';
import type { ExtensionApi, ToolCallResult, ToolInput } from './lib/types.ts';

const config = readPersonalConfig();
const secrets = config.secretPaths.map((path) => canonical(path, '/'));
const ownerOnly = config.ownerOnlyPaths.map((path) => canonical(path, '/'));

const SEARCH_TOOLS = new Set(['grep', 'ast_grep', 'find']);
/** The shell counts as writing: `read` is there to look at these files. */
const WRITE_TOOLS = new Set(['write', 'edit', 'ast_edit', 'bash']);

const deny = (rule: string, what: string): ToolCallResult => ({
  block: true,
  reason:
    `Blocked by guardrail "${rule}": ${what} This rule applies to every project. ` +
    'Do not look for another way to do it: tell the user what you need and why.',
});

/** Paths a call names: arguments, words of a shell command, quoted strings in code. */
function namedPaths(toolName: string, input: ToolInput): string[] {
  if (toolName === 'edit') return editTargets(input);
  if (toolName === 'write') return [textArgument(input, 'path')];
  if (SEARCH_TOOLS.has(toolName)) return searchRoots(input);
  const paths: string[] = [];
  if (toolName === 'bash') {
    for (const { program, args, redirects } of readCommands(textArgument(input, 'command'))) {
      for (const word of [program, ...args, ...redirects.map(({ target }) => target)]) {
        paths.push(word.replace(/^\$\{?HOME\}?(?=\/|$)/, '~'), ...word.split(/[=,@:]/));
      }
    }
    return paths;
  }
  for (const text of allStrings(input)) {
    // Code (`eval`, browser scripts): only the paths written in it can be seen.
    if (!text.includes('\n')) paths.push(text);
    paths.push(...(text.match(/(?:~|\/Users\/[^/\s'"`]+)\/[^\s'"`]*/g) ?? []));
  }
  return paths;
}

function check(toolName: string, input: ToolInput, cwd: string): ToolCallResult | undefined {
  for (const named of namedPaths(toolName, input)) {
    for (const reading of pathReadings(named)) {
      const path = canonical(reading.replace(/[*?[{].*$/, ''), cwd);
      if (secrets.some((secret) => isWithin(path, secret))) {
        return deny('home-secrets', `${named} holds the owner's credentials.`);
      }
      if (SEARCH_TOOLS.has(toolName) && secrets.some((secret) => isWithin(secret, path))) {
        return deny('home-secrets', `searching ${named} would read the owner's credentials.`);
      }
      if (WRITE_TOOLS.has(toolName) && ownerOnly.some((owned) => isWithin(path, owned))) {
        return deny('owner-only-config', `${named} decides what OMP may do.`);
      }
    }
  }
  return undefined;
}

/** OMP loads `.omp/` from the exact folder it starts in: elsewhere, the repo's guardrails are off. */
function startedBelowGuardrails(cwd: string): ToolCallResult | undefined {
  const root = projectRoot(cwd);
  if (root === realpathSync(cwd) || !readConfig(root)) return undefined;
  return deny(
    'start-at-the-root',
    `this repo has guardrails that OMP only loads from ${join(root, '.')}. Ask the user to restart OMP there.`,
  );
}

export default function homeSecrets(pi: ExtensionApi): void {
  pi.setLabel('Home secrets');
  pi.on(
    'tool_call',
    ({ toolName, input }, ctx) =>
      startedBelowGuardrails(ctx.cwd) ?? check(toolName, input, ctx.cwd),
  );
}
