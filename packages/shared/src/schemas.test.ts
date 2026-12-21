import { describe, expect, it } from 'vitest';

import { apiErrorSchema, healthResponseSchema } from './schemas.ts';

describe('healthResponseSchema', () => {
  it('accepts a valid health response', () => {
    const body = { status: 'ok', uptime: 12.5, timestamp: new Date().toISOString() };
    expect(healthResponseSchema.parse(body)).toEqual(body);
  });

  it('rejects an unknown status', () => {
    const body = { status: 'degraded', uptime: 1, timestamp: new Date().toISOString() };
    expect(healthResponseSchema.safeParse(body).success).toBe(false);
  });

  it('rejects a timestamp that is not ISO 8601', () => {
    const body = { status: 'ok', uptime: 1, timestamp: 'yesterday' };
    expect(healthResponseSchema.safeParse(body).success).toBe(false);
  });
});

describe('apiErrorSchema', () => {
  it('accepts an error with a code and a message', () => {
    const body = { error: { code: 'not_found', message: 'Not found' } };
    expect(apiErrorSchema.parse(body)).toEqual(body);
  });

  it('rejects an error without a code', () => {
    expect(apiErrorSchema.safeParse({ error: { message: 'Oops' } }).success).toBe(false);
  });
});
