import { describe, expect, it } from 'vitest';

import { fetchHealth } from './api';

const respondWith = (body: unknown, status = 200): typeof fetch => {
  return async () => Response.json(body, { status });
};

describe('fetchHealth', () => {
  it('returns a response that matches the shared schema', async () => {
    const body = { status: 'ok', uptime: 3, timestamp: new Date().toISOString() };
    await expect(fetchHealth(respondWith(body))).resolves.toEqual(body);
  });

  it('rejects a response that does not match the schema', async () => {
    await expect(fetchHealth(respondWith({ status: 'ok' }))).rejects.toThrow(/expected/i);
  });

  it('rejects an error status', async () => {
    const body = { error: { code: 'internal_error', message: 'Internal server error' } };
    await expect(fetchHealth(respondWith(body, 500))).rejects.toThrow('status 500');
  });
});
