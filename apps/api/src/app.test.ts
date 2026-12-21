import { apiErrorSchema, healthResponseSchema } from '@product-base/shared';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from './app.ts';

const WEB_ORIGIN = 'http://localhost:3000';
const app = createApp({ WEB_ORIGIN });

describe('GET /health', () => {
  it('answers with the shared health schema', async () => {
    const response = await app.request('/health');
    expect(response.status).toBe(200);
    expect(healthResponseSchema.safeParse(await response.json()).success).toBe(true);
  });

  it('sets the security headers', async () => {
    const response = await app.request('/health');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(response.headers.get('strict-transport-security')).toContain('max-age=');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
  });
});

describe('CORS', () => {
  it('allows the web app origin', async () => {
    const response = await app.request('/health', { headers: { Origin: WEB_ORIGIN } });
    expect(response.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
  });

  it('refuses any other origin', async () => {
    const response = await app.request('/health', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' },
    });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('errors', () => {
  it('answers an unknown route with a 404 in the shared error format', async () => {
    const response = await app.request('/does-not-exist');
    expect(response.status).toBe(404);
    const body: unknown = await response.json();
    expect(apiErrorSchema.parse(body).error.code).toBe('not_found');
  });

  it('answers a crash with a 500 that leaks no details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const crashing = createApp({ WEB_ORIGIN });
    crashing.get('/crash', () => {
      throw new Error('database password is hunter2');
    });
    const response = await crashing.request('/crash');
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).not.toContain('hunter2');
    expect(apiErrorSchema.parse(JSON.parse(text)).error.code).toBe('internal_error');
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
