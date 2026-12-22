import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { git, globToRegExp, relativeTo } from './paths.ts';

export interface GuardrailsConfig {
  requireSandbox: boolean;
  readableEnvFiles: string[];
  protectedPaths: string[];
  /** Files OMP loads as code or MCP servers at startup, outside the sandbox. */
  agentConfigPaths: string[];
  appendOnly: { glob: string; refs: string[] };
  tools: Record<'read' | 'search' | 'write' | 'shell' | 'neutral' | 'mcpServers', string[]>;
  commands: { rule: string; program: string; pattern: string; section: string }[];
}

/** The guardrails of the project at `root`, or null when it has none. */
export function readConfig(root: string): GuardrailsConfig | null {
  const file = join(root, '.omp/extensions/guardrails/guardrails.json');
  if (!existsSync(file)) return null;
  const config: GuardrailsConfig = JSON.parse(readFileSync(file, 'utf8'));
  return config;
}

/** `{a,b}` spelled out, since the sandbox does not read braces. */
function expandBraces(glob: string): string[] {
  const match = /^(.*)\{([^{}]+)\}(.*)$/.exec(glob);
  if (!match) return [glob];
  const [, before = '', options = '', after = ''] = match;
  return options.split(',').flatMap((option) => expandBraces(before + option + after));
}

/** Files of an append-only folder that already exist on the main branch. */
function frozenFiles(root: string, { glob, refs }: GuardrailsConfig['appendOnly']): string[] {
  const listed = refs.map((ref) => git(root, 'ls-tree', '-r', '--name-only', ref));
  // Without a main branch to compare with, everything already committed is frozen.
  const known = listed.some((files) => files !== null) ? listed : [git(root, 'ls-files')];
  const pattern = globToRegExp(glob);
  return [...new Set(known.flatMap((files) => (files ?? '').split('\n')))].filter((file) =>
    pattern.test(file),
  );
}

/** Globs, relative to `root`, of everything the agent must not write. */
export const protectedGlobs = (root: string, config: GuardrailsConfig): string[] => [
  ...[...config.protectedPaths, ...config.agentConfigPaths].flatMap(expandBraces),
  ...frozenFiles(root, config.appendOnly),
];

/** The glob protecting a canonical path, or null. A folder holding protected files counts too. */
export function protectingGlob(root: string, globs: string[], path: string): string | null {
  const inside = relativeTo(root, path);
  if (inside === null) return null;
  const found = globs.find((glob) => {
    if (globToRegExp(glob).test(inside)) return true;
    const base = glob.replace(/\/?\*.*$/, '').toLowerCase();
    return base === inside || inside === '' || base.startsWith(`${inside}/`);
  });
  return found ?? null;
}

/** Whether a file name is an environment file that may hold secrets. */
export function isEnvFile(path: string, readable: string[]): boolean {
  const name = basename(path).toLowerCase();
  // `.env.example:1-20` reads some lines of a readable file.
  const allowed = readable.some((file) => name === file || name.startsWith(`${file}:`));
  return /^\.env(\..+)?$/.test(name) && !allowed;
}
