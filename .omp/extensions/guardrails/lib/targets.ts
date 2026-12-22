import type { ToolInput } from './types.ts';

/** A text argument, or '' when it is missing or not text. */
export function textArgument(input: ToolInput, name: string): string {
  const value = input[name];
  return typeof value === 'string' ? value : '';
}

const text = (value: unknown): string[] =>
  typeof value === 'string' && value !== '' ? [value] : [];

/** Every string inside a tool's arguments. */
export function allStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(allStrings);
}

/** Search tools take several paths in one string, separated by `;`, commas or spaces. */
export function searchRoots(input: ToolInput): string[] {
  const path = textArgument(input, 'path');
  return [path, ...path.split(/[;,\s]+/)].filter(Boolean);
}

// File headers of each `edit` format: sloppy, hashline, apply_patch, magic.
const EDIT_HEADERS = [
  /^@@\u200b?:open[ \t]+(.+)$/gmu,
  /^\s*¶+(.+)$/gmu,
  /^(\[[^\]\n]+\])\s*$/gmu,
  /^\s*MV[ \t]+(.+)$/gmu,
  /^\*\*\* (?:Add File|Update File|Delete File|Move to):[ \t]*(.+)$/gmu,
];
const MAGIC_HEADER = /^#[ \t]+(\S.*)$/gmu;

/** Files an `edit` call writes. Empty when none can be told, which the caller must refuse. */
export function editTargets(input: ToolInput): string[] {
  const targets = ['path', '_path', 'file_path'].flatMap((key) => text(input[key]));
  if (Array.isArray(input['paths'])) targets.push(...input['paths'].flatMap(text));
  if (Array.isArray(input['edits'])) {
    const edits: ToolInput[] = input['edits'];
    for (const edit of edits) targets.push(...text(edit['path']), ...text(edit['rename']));
  }
  const payload = [...text(input['input']), ...text(input['_input'])].join('\n');
  const headers = (pattern: RegExp): string[] =>
    [...payload.matchAll(pattern)].flatMap((match) => text(match[1]));
  targets.push(...EDIT_HEADERS.flatMap(headers));
  return targets.length > 0 ? targets : headers(MAGIC_HEADER);
}
