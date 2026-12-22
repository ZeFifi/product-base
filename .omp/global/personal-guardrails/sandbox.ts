// Runs every command of the `bash` tool, and all its child processes, in the macOS sandbox. The
// command is rewritten before it runs, so subagents and background services are covered too. If the
// sandbox cannot start, the command is refused: it never runs outside.
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { SandboxManager } from '@anthropic-ai/sandbox-runtime';

import { type ProjectSettings, readPersonalConfig } from './config.ts';
import { canonical, git, isWithin, pathKey, projectRoot } from './lib/paths.ts';
import { protectedGlobs, readConfig } from './lib/protection.ts';
import { quote } from './lib/shell.ts';
import { textArgument } from './lib/targets.ts';
import { type ContextMessage, type ExtensionApi, publishSandbox } from './lib/types.ts';

const { sandbox: settings, secretPaths, ownerOnlyPaths } = readPersonalConfig();

/** OMP's own commands: a line with just one of them starts no program, and OMP checks its call. */
const TOOL_COMMAND =
  /^\s*(?:mcp__\w+|ast_edit|ast_grep|resolve|reject|propose|report_issue)(?=\s|$)(?:[^'"\\;&|<>()$`\n#]|'[^']*'|"[^"\\$`]*")*$/;

const absolute = (path: string): string => canonical(path, '/');

const isDisabled = (cwd: string): boolean =>
  settings.disabledIn.some((folder) => isWithin(canonical(cwd, '/'), absolute(folder)));

function projectSettings(root: string): ProjectSettings {
  const entry = Object.entries(settings.projects).find(
    ([path]) => pathKey(absolute(path)) === pathKey(root),
  );
  return entry?.[1] ?? {};
}

/** Where the wrapped commands are written. No sandboxed command may change them. */
const SCRIPTS = join(absolute(tmpdir()), 'omp-sandbox-');

function policy(root: string) {
  const project = projectSettings(root);
  const guardrails = readConfig(root);
  // In a linked worktree, commits are written to the main checkout's .git folder.
  const gitFolder = git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir')?.trim();
  return {
    network: {
      allowedDomains: [...settings.allowedDomains, ...(project.allowedDomains ?? [])],
      deniedDomains: [],
      allowLocalPorts: project.allowLocalPorts ?? settings.allowLocalPorts,
    },
    filesystem: {
      denyRead: ['/**/.env', '/**/.env.*', ...secretPaths.map(absolute)],
      allowRead: ['/**/.env.example'],
      allowWrite: [
        root,
        absolute(tmpdir()),
        ...settings.allowWrite.map(absolute),
        ...(gitFolder ? [gitFolder] : []),
      ],
      denyWrite: [
        `${SCRIPTS}*`,
        `${SCRIPTS}*/**`,
        ...ownerOnlyPaths.map(absolute),
        ...(gitFolder ? [join(gitFolder, 'hooks'), join(gitFolder, 'config')] : []),
        ...(guardrails ? protectedGlobs(root, guardrails).map((glob) => join(root, glob)) : []),
      ],
    },
  };
}

let started: Promise<{ manager: typeof SandboxManager; folder: string }> | undefined;
let commandCount = 0;

/** Starts the filtering proxy once per process. A failure is kept: every later command is refused. */
function start(root: string): NonNullable<typeof started> {
  started ??= (async () => {
    const { SandboxManager: manager } = await import('@anthropic-ai/sandbox-runtime');
    if (!manager.isSupportedPlatform()) throw new Error('this system has no supported sandbox');
    const { errors } = manager.checkDependencies();
    if (errors.length > 0) throw new Error(errors.join('; '));
    await manager.initialize(policy(root));
    const folder = mkdtempSync(SCRIPTS);
    const run = join(folder, 'run');
    writeFileSync(run, '#!/bin/bash\nexec /bin/bash "${0%/*}/$1.sh"\n');
    chmodSync(run, 0o700);
    process.once('exit', () => rmSync(folder, { recursive: true, force: true }));
    return { manager, folder };
  })();
  return started;
}

/** `VAR` as `VAR="$VAR"` when it is set: everything else, tokens included, is dropped. */
const passed = (name: string): string => `\${${name}+"${name}=$${name}"}`;

async function wrap(command: string, cwd: string): Promise<string> {
  const root = projectRoot(cwd);
  const { manager, folder } = await start(root);
  const rules = policy(root);
  const sandboxed = await manager.wrapWithSandbox(command, undefined, rules);
  const fixed = Object.entries({
    NODE_USE_ENV_PROXY: '1',
    // Caches live in the home folder by default, where the sandbox does not write.
    XDG_CACHE_HOME: '/tmp/omp-cache',
    npm_config_cache: '/tmp/omp-cache/npm',
    // `pnpm exec` would otherwise reinstall by itself, which needs the pnpm store outside the project.
    pnpm_config_verify_deps_before_run: 'false',
    ...projectSettings(root).env,
  });
  const environment = [
    ...settings.passEnv.map(passed),
    ...fixed.map(([name, value]) => quote(`${name}=${value}`)),
  ];
  const id = `${process.pid}-${++commandCount}`;
  const script = `exec /usr/bin/env -i ${environment.join(' ')} /bin/bash -c ${quote(sandboxed)}\n`;
  writeFileSync(join(folder, `${id}.sh`), script, { mode: 0o600 });
  // The command stays readable in the transcript; the script is what runs.
  return `${quote(join(folder, 'run'))} ${id} ${quote(command)}`;
}

/** The command the model wrote, from the wrapped one. */
function unwrap(command: string): string {
  const match = /^'[^']*\/omp-sandbox-[^/']+\/run' \S+ ('(?:[^']|'\\'')*')\s*$/.exec(command);
  return match?.[1] ? match[1].slice(1, -1).replaceAll(`'\\''`, "'") : command;
}

/** A conversation message with the original commands, so the model is not puzzled by the wrapper. */
function withOriginalCommands(message: ContextMessage): ContextMessage {
  if (message.role !== 'assistant' || !Array.isArray(message.content)) return message;
  const content = message.content.map((block) => {
    const command = block.type === 'toolCall' ? block.arguments?.['command'] : undefined;
    if (typeof command !== 'string' || block.name !== 'bash') return block;
    return Object.assign({}, block, {
      arguments: { ...block.arguments, command: unwrap(command) },
    });
  });
  return { ...message, content };
}

const REFUSED = /Operation not permitted|EPERM|blocked-by-sandbox|CONNECT tunnel failed/;

export default function sandbox(pi: ExtensionApi): void {
  pi.setLabel('Sandbox');
  publishSandbox({ covers: (cwd) => !isDisabled(cwd), wrap });

  pi.on('tool_call', async ({ toolName, input }, ctx) => {
    if (toolName !== 'bash' || isDisabled(ctx.cwd)) return undefined;
    const command = unwrap(textArgument(input, 'command'));
    if (TOOL_COMMAND.test(command)) return undefined;
    try {
      return { input: { ...input, command: await wrap(command, ctx.cwd) } };
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      return { block: true, reason: `The sandbox could not start, so nothing ran: ${why}` };
    }
  });

  pi.on('context', ({ messages }) => ({ messages: messages.map(withOriginalCommands) }));

  pi.on('tool_result', ({ toolName, content }, ctx) => {
    if (toolName !== 'bash' || isDisabled(ctx.cwd)) return undefined;
    if (!content.some(({ text }) => REFUSED.test(text ?? ''))) return undefined;
    return {
      additionalContext:
        'The sandbox may have refused part of this command: it reads no secrets, writes only in the ' +
        'project and the temporary folders, and reaches only npm and GitHub. Do not work around it: if the task ' +
        'needs more, tell the user what to run or to allow.',
    };
  });
}
