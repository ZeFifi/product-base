import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Example table. Every table that holds customer data carries an `account_id`
 * column referencing `accounts.id`, and every query on it filters by the
 * signed-in account. See AGENTS.md, "Protected patterns".
 */
export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
