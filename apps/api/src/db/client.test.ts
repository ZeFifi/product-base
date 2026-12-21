import { fileURLToPath } from 'node:url';

import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createDb } from './client.ts';
import { accounts } from './schema.ts';

// Integration test: needs Postgres (`pnpm db:up`). scripts/check.sh starts it when needed.
const databaseUrl = process.env['DATABASE_URL'];
if (databaseUrl === undefined) throw new Error('DATABASE_URL is missing: run `pnpm db:up`.');

const db = createDb(databaseUrl);

beforeAll(async () => {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)) });
});

afterAll(async () => {
  await db.$client.end();
});

describe('database', () => {
  it('applies the migrations and round-trips a row', async () => {
    const [created] = await db.insert(accounts).values({ name: 'Test account' }).returning();
    expect(created?.name).toBe('Test account');
    if (created === undefined) return;

    const found = await db.select().from(accounts).where(eq(accounts.id, created.id));
    expect(found).toHaveLength(1);

    await db.delete(accounts).where(eq(accounts.id, created.id));
  });
});
