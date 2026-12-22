// Blocks tool calls that would expose a secret, destroy work or weaken the checks. The lists are in
// guardrails.json, the reasons in docs/decisions/0007-omp-guardrails.md.
import { existsSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  canonical,
  git,
  globToRegExp,
  hasGlob,
  pathReadings,
  projectRoot,
  relativeTo,
} from './lib/paths.ts';
import {
  type GuardrailsConfig,
  isEnvFile,
  protectedGlobs,
  protectingGlob,
  readConfig,
} from './lib/protection.ts';
import { type Command, readCommands } from './lib/shell.ts';
import { allStrings, editTargets, searchRoots, textArgument } from './lib/targets.ts';
import type { ExtensionApi, ToolCallEvent, ToolCallResult, ToolInput } from './lib/types.ts';

const EXTENSION_ROOT = canonical(fileURLToPath(new URL('../../..', import.meta.url)), '/');

/** Files `ast_edit` cannot parse, so a folder holding only those is safe to rewrite. */
const NOT_CODE = new Set(['.sql', '.md', '']);

const deny = (rule: string, what: string, section: string): ToolCallResult => ({
  block: true,
  reason:
    `Blocked by guardrail "${rule}": ${what} See AGENTS.md, "${section}". ` +
    `Do not look for another way to do it: tell the user what you need and why.`,
});

class Guard {
  readonly #cwd: string;
  readonly #root: string;
  readonly #config: GuardrailsConfig;

  constructor(cwd: string) {
    const root = projectRoot(cwd);
    const own = readConfig(root);
    this.#cwd = cwd;
    // An isolated copy of the repo has its own config; anywhere else, this extension's one applies.
    this.#root = own ? root : EXTENSION_ROOT;
    const config = own ?? readConfig(EXTENSION_ROOT);
    if (!config) throw new Error('guardrails.json is missing');
    this.#config = config;
  }

  check({ toolName, input }: ToolCallEvent): ToolCallResult | undefined {
    const { tools } = this.#config;
    if (tools.shell.includes(toolName)) return this.#shell(textArgument(input, 'command'));
    if (tools.read.includes(toolName)) return this.#envFile(allStrings(input));
    if (tools.search.includes(toolName)) return this.#search(toolName, input);
    if (tools.write.includes(toolName)) return this.#write(toolName, input);
    if (tools.neutral.includes(toolName)) return undefined;
    if (tools.mcpServers.some((server) => toolName.startsWith(`mcp__${server}_`))) {
      return this.#envFile(allStrings(input));
    }
    return deny(
      'unclassified-tool',
      `"${toolName}" is not listed in guardrails.json, so nothing checks what it does.`,
      'Checks',
    );
  }

  #envFile(paths: string[]): ToolCallResult | undefined {
    const readable = this.#config.readableEnvFiles;
    const found = paths
      .flatMap(pathReadings)
      .find((path) => isEnvFile(path, readable) || isEnvFile(canonical(path, this.#cwd), readable));
    return found === undefined
      ? undefined
      : deny(
          'env-files',
          `${found} may hold secrets; only ${readable.join(' and ')} can be read.`,
          'Secrets',
        );
  }

  #search(toolName: string, input: ToolInput): ToolCallResult | undefined {
    const roots = searchRoots(input).filter((root) => !root.startsWith('!'));
    const blocked = this.#envFile(roots) ?? this.#envGlob(roots);
    if (blocked || toolName !== 'grep') return blocked;
    const isFile = (root: string): boolean =>
      statSync(resolve(this.#cwd, root), { throwIfNoEntry: false })?.isFile() ?? false;
    if (roots.length > 0 && roots.every(isFile)) return undefined;
    // `gitignore: false` would reach .env files below the folder: leave them out of the search.
    const path = textArgument(input, 'path') || '.';
    return { input: { ...input, path: `${path};!**/.env;!**/.env.*` } };
  }

  /** `.env*` and the like: a pattern written to match environment files. */
  #envGlob(words: string[]): ToolCallResult | undefined {
    const found = words.find((word) => {
      const name = word.split('/').pop() ?? '';
      return hasGlob(name) && name.startsWith('.e') && globToRegExp(name).test('.env');
    });
    return found === undefined
      ? undefined
      : deny('env-files', `${found} matches files that may hold secrets.`, 'Secrets');
  }

  #write(toolName: string, input: ToolInput): ToolCallResult | undefined {
    if (toolName === 'ast_edit') return this.#rewrite(allStrings(input['paths']));
    const targets = toolName === 'edit' ? editTargets(input) : allStrings(input['path']);
    if (targets.length === 0) {
      return deny(
        'protected-files',
        'the file to write could not be read from the call.',
        'Checks',
      );
    }
    for (const target of targets) {
      const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(target.trim())?.[1]?.toLowerCase();
      if (scheme === 'cfg' || scheme === 'ssh') {
        return deny('protected-files', `${scheme}:// writes can bypass the guardrails.`, 'Checks');
      }
      if (scheme === 'proc') {
        const typed = this.#shell(textArgument(input, 'content'));
        if (typed?.block) return typed;
      }
      if (scheme === 'conflict') {
        const unmerged = git(this.#root, 'diff', '--name-only', '--diff-filter=U') ?? '';
        const blocked = this.#protected(unmerged.split('\n').filter(Boolean), this.#root);
        if (blocked) return blocked;
      }
    }
    return this.#envFile(targets) ?? this.#protected(targets.flatMap(pathReadings), this.#cwd);
  }

  #protected(paths: string[], cwd: string): ToolCallResult | undefined {
    const globs = protectedGlobs(this.#root, this.#config);
    for (const path of paths) {
      const target = canonical(path, cwd);
      const glob = protectingGlob(this.#root, globs, target);
      if (glob !== null) return this.#denyWrite(path, glob);
      if (relativeTo(this.#root, target)?.startsWith('.git/')) return this.#denyWrite(path, '.git');
    }
    return undefined;
  }

  #denyWrite(path: string, glob: string): ToolCallResult {
    if (globToRegExp(this.#config.appendOnly.glob).test(glob)) {
      return deny(
        'migrations-append-only',
        `${path} is already on main; write a new migration instead.`,
        'Protected patterns',
      );
    }
    return deny(
      'protected-files',
      `${path} is covered by "${glob}", which decides what passes review; only the owner changes it.`,
      glob.startsWith('tests/') ? 'Tests' : 'Checks',
    );
  }

  /** `ast_edit` takes folders and globs: refuse those that reach a protected code file. */
  #rewrite(entries: string[]): ToolCallResult | undefined {
    const globs = protectedGlobs(this.#root, this.#config);
    const files = (git(this.#root, 'ls-files', '-co', '--exclude-standard') ?? '')
      .split('\n')
      .filter((file) => !NOT_CODE.has(extname(file)))
      .map((file) => canonical(file, this.#root))
      .filter((file) => protectingGlob(this.#root, globs, file) !== null);
    for (const entry of entries.flatMap(pathReadings)) {
      // A glob is judged on the folder it starts from.
      const start = canonical(entry.replace(/\/?[^/]*[*?[{].*$/, '') || '.', this.#cwd);
      const reached = files.find((file) => relativeTo(start, file) !== null);
      if (reached !== undefined) {
        const inside = relativeTo(this.#root, reached) ?? reached;
        return deny(
          'protected-files',
          `"${entry}" reaches ${inside}, which only the owner changes. Name narrower folders.`,
          'Checks',
        );
      }
    }
    return (
      this.#envFile(entries) ??
      this.#protected(
        entries.filter((e) => !hasGlob(e)),
        this.#cwd,
      )
    );
  }

  #shell(text: string): ToolCallResult | undefined {
    for (const command of readCommands(text)) {
      const blocked =
        this.#envInShell(command) ?? this.#forbiddenCommand(command) ?? this.#shellWrite(command);
      if (blocked) return blocked;
    }
    return undefined;
  }

  #envInShell({ args, program, redirects }: Command): ToolCallResult | undefined {
    const words = [program, ...args, ...redirects.map(({ target }) => target)];
    const pieces = words.flatMap((word) => [word].concat(word.split(/[=,@]/))).filter(Boolean);
    const inCode = args.some((arg) => /\s|\(/.test(arg)) && INTERPRETERS.has(program);
    const quoted = inCode ? args.flatMap((arg) => arg.match(/[\w./~-]*\.env[\w.-]*/g) ?? []) : [];
    return this.#envFile([...pieces, ...quoted]) ?? this.#envGlob(pieces);
  }

  #forbiddenCommand(command: Command): ToolCallResult | undefined {
    const { program, args } = command;
    if (skipsHooks(command)) {
      return deny('skipped-hooks', 'the Git hooks must run; fix what they report.', 'Checks');
    }
    const words = program === 'git' ? withoutGitOptions(args) : args;
    const line = words.join(' ');
    const rule = this.#config.commands.find(
      (entry) =>
        new RegExp(`^${entry.program}$`).test(program) && new RegExp(entry.pattern).test(line),
    );
    if (rule) return deny(rule.rule, `\`${program} ${line}\` is not allowed.`, rule.section);
    if (program !== 'git') return undefined;
    if ((words[0] ?? '').startsWith('$') || args.some((arg) => /^alias\./i.test(arg))) {
      return deny('destructive-git', 'write the git subcommand in full.', 'Pull requests');
    }
    return this.#checkoutOfFiles(words)
      ? deny(
          'destructive-git',
          `\`git ${line}\` overwrites files that may hold uncommitted work. Use \`git switch\` to change branch.`,
          'Pull requests',
        )
      : undefined;
  }

  /** `git checkout <file>` discards changes just like `git checkout -- <file>`. */
  #checkoutOfFiles([subcommand, ...args]: string[]): boolean {
    if (subcommand !== 'checkout' || args.some((arg) => /^(-[bBt]|--orphan|--track)$/.test(arg))) {
      return false;
    }
    const names = args.filter((arg) => !arg.startsWith('-'));
    return names.length > 1 || names.some((name) => existsSync(resolve(this.#cwd, name)));
  }

  #shellWrite({ args, program, redirects }: Command): ToolCallResult | undefined {
    const targets = redirects.filter(({ write }) => write).map(({ target }) => target);
    // An empty argument (`sed -i ''` on macOS) names no file.
    const names = args.filter((arg) => arg !== '' && !arg.startsWith('-'));
    if (COPIES.has(program)) {
      const destination = names.at(-1) ?? '';
      const sources = names.slice(0, -1);
      const intoFolder = statSync(resolve(this.#cwd, destination), { throwIfNoEntry: false });
      if (intoFolder?.isDirectory()) {
        targets.push(...sources.map((source) => join(destination, basename(source))));
      } else {
        targets.push(destination);
      }
      if (program === 'mv') targets.push(...sources);
    }
    if (WRITES_ALL.has(program)) targets.push(...names);
    if (EDITS_IN_PLACE.has(program) && args.some((arg) => /^(-[a-z]*i|--in-place)/.test(arg))) {
      targets.push(...names);
    }
    if (program === 'dd') {
      targets.push(...args.filter((arg) => arg.startsWith('of=')).map((arg) => arg.slice(3)));
    }
    return this.#protected(targets, this.#cwd);
  }
}

const INTERPRETERS = new Set(['node', 'bun', 'deno', 'python', 'python3', 'ruby', 'perl', 'awk']);
const COPIES = new Set(['cp', 'mv', 'ln', 'install', 'rsync']);
const WRITES_ALL = new Set(['rm', 'rmdir', 'unlink', 'tee', 'touch', 'truncate', 'chmod']);
const EDITS_IN_PLACE = new Set(['sed', 'gsed', 'perl', 'awk', 'gawk', 'sd']);

/** `git -C dir -c key=value reset` → `reset`. */
function withoutGitOptions(args: string[]): string[] {
  let index = 0;
  while (args[index]?.startsWith('-')) {
    index += /^(-C|-c|--git-dir|--work-tree|--namespace)$/.test(args[index] ?? '') ? 2 : 1;
  }
  return args.slice(index);
}

/** `--no-verify`, `commit -n`, `LEFTHOOK=0` or another hooks folder. */
function skipsHooks({ program, args, words }: Command): boolean {
  if (words.some((word) => /^LEFTHOOK(_EXCLUDE)?=/.test(word))) return true;
  if (program !== 'git') return false;
  const [subcommand, ...rest] = withoutGitOptions(args);
  return (
    args.some((arg) => arg === '--no-verify' || /^core\.hookspath=/i.test(arg)) ||
    (subcommand === 'commit' && rest.some((arg) => /^-[aeqsv]*n/.test(arg))) ||
    (subcommand === 'config' &&
      !rest.some((arg) => /^(--get|get)$/.test(arg)) &&
      rest.some((arg) => /^core\.hookspath$/i.test(arg)))
  );
}

export default function guardrails(pi: ExtensionApi): void {
  pi.setLabel('Guardrails');
  pi.on('tool_call', (event, ctx) => new Guard(ctx.cwd).check(event));
}
