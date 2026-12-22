import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';

/** Absolute path with `~` expanded and every symlink resolved, even when the file does not exist. */
export function canonical(path: string, cwd: string): string {
  const expanded = path === '~' || path.startsWith('~/') ? homedir() + path.slice(1) : path;
  let existing = resolve(cwd, expanded);
  const missing: string[] = [];
  for (;;) {
    try {
      return join(realpathSync(existing), ...missing);
    } catch {
      const parent = dirname(existing);
      if (parent === existing) return join(existing, ...missing);
      missing.unshift(basename(existing));
      existing = parent;
    }
  }
}

/** Comparison key: macOS file names ignore case and Unicode composition. */
export const pathKey = (path: string): string => path.normalize('NFC').toLowerCase();

/** Whether `path` is `parent` or lies below it. Both canonical. */
export function isWithin(path: string, parent: string): boolean {
  const [child, root] = [pathKey(path), pathKey(parent)];
  return child === root || child.startsWith(root === '/' ? root : `${root}/`);
}

/** Path below `root` with the case ignored, or null when it is elsewhere. Both canonical. */
export function relativeTo(root: string, path: string): string | null {
  return isWithin(path, root) ? relative(pathKey(root), pathKey(path)) : null;
}

/** Glob to case-insensitive RegExp: `**` crosses folders, `*` and `?` do not. */
export function globToRegExp(glob: string): RegExp {
  const source = glob.replace(/\*\*\/|\*\*|\*|\?|[.+^${}()|[\]\\]/g, (token) => {
    if (token === '**/') return '(?:.*/)?';
    if (token === '**') return '.*';
    if (token === '*') return '[^/]*';
    if (token === '?') return '[^/]';
    return `\\${token}`;
  });
  return new RegExp(`^${source}$`, 'i');
}

export const hasGlob = (path: string): boolean => /[*?[{]/.test(path);

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * Every file a tool's path argument may name: OMP accepts `file:1-20`, `archive.zip:inner/file`,
 * `[file#TAG]`, `@file`, `file://…` and `scheme://host/file`. Listing too many readings only blocks
 * more.
 */
export function pathReadings(raw: string): string[] {
  const text = raw
    .trim()
    .replace(/^\[(.*?)(?:#[0-9a-f]{4})?\]$/i, '$1')
    .replace(/^(["'])(.*)\1$/, '$2');
  const readings = new Set<string>();
  for (const spelled of [text, decode(text)]) {
    const bare = spelled.replace(/^@/, '');
    const url = /^[a-z][a-z0-9+.-]*:\/\/([^/]*)(\/.*)?$/i.exec(bare);
    const local = url ? [url[1] ?? '', url[2] ?? ''] : [bare];
    for (const path of local) {
      const parts = path.split(':');
      parts.forEach((part, index) => {
        readings.add(part);
        readings.add(parts.slice(0, index + 1).join(':'));
      });
    }
  }
  readings.delete('');
  return [...readings];
}

/** Runs git read-only, without anything the repo's configuration could make it execute. */
export function git(cwd: string, ...args: string[]): string | null {
  try {
    return execFileSync('git', ['-c', 'core.fsmonitor=false', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

/** Root of the git working tree holding `cwd`, or `cwd` itself outside a repository. */
export const projectRoot = (cwd: string): string =>
  canonical(git(cwd, 'rev-parse', '--show-toplevel')?.trim() || cwd, cwd);
