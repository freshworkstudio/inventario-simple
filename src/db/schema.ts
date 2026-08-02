/**
 * The app's tables. Every deploy applies whatever is in this file, so adding a
 * column is just editing it — there are no migration files to write or run.
 */
import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

/** What the warehouse holds. Not how much of it — that is the ledger's job. */
export const items = pgTable('items', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  unit: text('unit').notNull().default('unidades'),
  // The line under which somebody should be told. Zero means nobody cares.
  minimum: integer('minimum').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

/**
 * Every movement in and out, append-only. The stock of an item is the sum of
 * its movements and is never stored anywhere.
 *
 * This is the whole design of the app and it is worth being explicit about
 * why. A `stock` column on `items` has to be read, changed and written back,
 * and two people taking the last three boxes at the same moment both read 3,
 * both write 2, and one of the withdrawals disappears — the count is wrong and
 * nothing in the data says so. Appending two rows cannot lose either one.
 *
 * It also answers the question the app is really asked, which is not "how many
 * are there" but "who took them and when".
 */
export const movements = pgTable('movements', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  itemId: text('item_id')
    .notNull()
    .references(() => items.id, { onDelete: 'cascade' }),
  // Positive comes in, negative goes out. One column, because a movement is
  // one thing and splitting it into `in` and `out` means every sum has to
  // remember to subtract.
  delta: integer('delta').notNull(),
  reason: text('reason'),
  byName: text('by_name').notNull(),
  at: timestamp('at').notNull().defaultNow(),
})
