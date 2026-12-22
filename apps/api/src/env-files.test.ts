import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { envSchema } from './env.ts';

const read = (file: string) =>
  readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8').split('\n');

/** Each variable of an environment file, with the comment lines just above it. */
function variablesOf(file: string): Map<string, string> {
  const variables = new Map<string, string>();
  let comments: string[] = [];
  for (const line of read(file)) {
    const name = /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1];
    if (name !== undefined) variables.set(name, comments.join('\n'));
    comments = line.startsWith('#') ? [...comments, line] : [];
  }
  return variables;
}

const declared = variablesOf('.env.schema');

describe('.env.schema', () => {
  it('declares the variables of .env.example, and no other', () => {
    const example = variablesOf('.env.example');
    expect([...declared.keys()].toSorted()).toEqual([...example.keys()].toSorted());
  });

  it('declares every variable the API reads', () => {
    expect([...declared.keys()]).toEqual(expect.arrayContaining(Object.keys(envSchema.shape)));
  });

  // Varlock hides only the values marked sensitive: a forgotten mark would print the secret.
  it('marks every variable named like a secret as sensitive', () => {
    const unmarked = [...declared]
      .filter(([name]) => /KEY|SECRET|TOKEN|PASSWORD/.test(name))
      .filter(([, comments]) => !/@sensitive\b(?!=false)/.test(comments));
    expect(unmarked).toEqual([]);
  });

  it('holds no value', () => {
    expect(read('.env.schema').filter((line) => /^[A-Z][A-Z0-9_]*=./.test(line))).toEqual([]);
  });
});
