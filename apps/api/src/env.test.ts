import { describe, expect, it } from 'vitest';

import { EnvError, loadEnv } from './env.ts';

const valid = {
  NODE_ENV: 'test',
  API_PORT: '8787',
  DATABASE_URL: 'postgres://app:app@localhost:5432/app',
  WEB_ORIGIN: 'http://localhost:3000',
  EMAIL_FROM: 'Product Base <hello@example.com>',
};

function envErrorFor(source: Record<string, string>): EnvError {
  try {
    loadEnv(source);
  } catch (error) {
    if (error instanceof EnvError) return error;
    throw error;
  }
  throw new Error('loadEnv accepted an invalid environment');
}

describe('loadEnv', () => {
  it('parses a complete environment', () => {
    const env = loadEnv(valid);
    expect(env.API_PORT).toBe(8787);
    expect(env.RESEND_API_KEY).toBeUndefined();
  });

  it('names every missing variable and points to .env.example', () => {
    const { DATABASE_URL: _db, WEB_ORIGIN: _origin, EMAIL_FROM: _from, ...incomplete } = valid;
    const error = envErrorFor(incomplete);
    expect(error.problems.map((problem) => problem.split(':')[0])).toEqual([
      'DATABASE_URL',
      'WEB_ORIGIN',
      'EMAIL_FROM',
    ]);
    expect(error.message).toContain('.env.example');
  });

  it('treats an empty value as missing', () => {
    expect(envErrorFor({ ...valid, DATABASE_URL: '' }).problems[0]).toMatch(/^DATABASE_URL/);
  });
});
