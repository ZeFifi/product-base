import { serve } from '@hono/node-server';

import { createApp } from './app.ts';
import { type Env, EnvError, loadEnv } from './env.ts';

let env: Env;
try {
  env = loadEnv();
} catch (error) {
  if (!(error instanceof EnvError)) throw error;
  console.error(error.message);
  process.exit(1);
}

serve({ fetch: createApp(env).fetch, port: env.API_PORT }, (info) => {
  console.warn(`API listening on http://localhost:${info.port}`);
});
