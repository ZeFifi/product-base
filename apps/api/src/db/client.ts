import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import * as schema from './schema.ts';

/** Drizzle builds parameterised queries: never concatenate input into `sql` strings. */
export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl);
  return drizzle({ client, schema });
}
