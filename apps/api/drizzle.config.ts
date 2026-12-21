import { existsSync } from 'node:fs';

import { defineConfig } from 'drizzle-kit';

// drizzle-kit doesn't read the root .env file by itself.
const envFile = '../../.env';
if (process.env['DATABASE_URL'] === undefined && existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env['DATABASE_URL'];
if (url === undefined) throw new Error('DATABASE_URL is missing. Copy .env.example to .env.');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url },
});
