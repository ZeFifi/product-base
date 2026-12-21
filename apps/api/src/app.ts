import { type ApiError, type HealthResponse, healthResponseSchema } from '@product-base/shared';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';

import type { Env } from './env.ts';

const apiError = (code: string, message: string): ApiError => ({ error: { code, message } });

/** Builds the API without starting a server, so tests can call `app.request()`. */
export function createApp(env: Pick<Env, 'WEB_ORIGIN'>) {
  const app = new Hono();

  app.use(secureHeaders());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));

  app.get('/health', (c) => {
    const body: HealthResponse = healthResponseSchema.parse({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
    return c.json(body);
  });

  app.notFound((c) => c.json(apiError('not_found', 'Not found'), 404));

  app.onError((error, c) => {
    // Log the details on the server; never send them to the client.
    console.error(error);
    return c.json(apiError('internal_error', 'Internal server error'), 500);
  });

  return app;
}
