# Building an app on sube

This app runs on a platform that already handles deployment, the database and
sign-in. Your job is only the product.

## Never do these

- **Never write authentication.** No NextAuth, no login forms, no password
  fields, no session handling. Sign-in already works.
- **Never ask the user for API keys, database credentials or OAuth settings.**
  They are injected at deploy time. If you find yourself writing `.env`
  instructions, stop — something has gone wrong.
- **Never change `output: 'standalone'` in `next.config.ts`.** Without it the
  deployed bundle cannot boot.
- **Never edit `middleware.ts`.** It mounts the platform's own routes.
- **Never change the `@sube.sh/sdk` entry in `package.json`.** It points at
  a tarball the platform serves, not at the npm registry, and `^0.1.0` or any
  other version range resolves to nothing. Add whatever other dependencies you
  need in the normal way.

## Who is looking at the page

```tsx
import { requireUser, getUser } from '@sube.sh/sdk/server'

// Signed-in visitors only; everyone else is sent to sign in.
export default async function Page() {
  const user = await requireUser()
  return <p>Hi {user.name ?? user.email}</p>
}

// Or let anonymous visitors through and branch yourself.
const user = await getUser()  // User | null
```

`user` is `{ id, email, name, avatarUrl }`. Use `user.id` as the owner of any
row a person creates — that is how the app knows whose data is whose.

## Data

Define tables in `src/db/schema.ts`. Every deploy applies them, so there are no
migration files to write or run.

```ts
// src/db/schema.ts
import { pgTable, text, timestamp, integer } from 'drizzle-orm/pg-core'

export const expenses = pgTable('expenses', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull(),
  description: text('description').notNull(),
  amountCents: integer('amount_cents').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})
```

```ts
// anywhere on the server
import { db, eq, desc } from '@sube.sh/sdk/db'
import { expenses } from '@/src/db/schema'

const mine = await db.select().from(expenses)
  .where(eq(expenses.userId, user.id))
  .orderBy(desc(expenses.createdAt))
```

Write with Server Actions rather than API routes — fewer moving parts, and the
user's identity is available directly:

```tsx
async function addExpense(formData: FormData) {
  'use server'
  const user = await requireUser()
  await db.insert(expenses).values({
    userId: user.id,
    description: String(formData.get('description')),
    amountCents: Number(formData.get('amount')) * 100,
  })
  revalidatePath('/')
}
```

### Two traps in Server Actions, both silent

**Never put data on the submit button.**

```tsx
// Broken. Works before the page hydrates, does nothing afterwards.
<form action={decide}>
  <button type="submit" name="status" value="approved">Aprobar</button>
  <button type="submit" name="status" value="rejected">Rechazar</button>
</form>
```

Before React takes over, the browser submits the form natively and includes the
button that was pressed. After hydration React builds the `FormData` itself and
the submitter's `name` and `value` are gone — so `formData.get('status')` is
`''` and the action returns without doing anything. The same click works or
does nothing depending on how fast the page loaded, and nothing is logged.

Give each button its own action instead:

```tsx
<form action={approve}>
  <input type="hidden" name="id" value={row.id} />
  <button type="submit">Aprobar</button>
  <button type="submit" formAction={reject}>Rechazar</button>
</form>
```

**Shared logic between two actions goes at module scope.**

An inline `'use server'` function is lifted out of the component into its own
compiled function, so it cannot see the other functions declared beside it. A
nested helper that is also an action fails at runtime with
`decide is not defined` — the build passes, the page renders, and only the
click breaks.

```tsx
// module scope, no 'use server' — an ordinary function the actions can call
async function decide(formData: FormData, status: 'approved' | 'rejected') { … }

export default async function Page() {
  async function approve(formData: FormData) {
    'use server'
    await decide(formData, 'approved')
  }
  …
}
```

## Files

```ts
import { storage } from '@sube.sh/sdk/storage'

await storage.put('reports/july.pdf', bytes, 'application/pdf')
const url = await storage.temporaryUrl('reports/july.pdf')  // link for the browser
```

## Showing who is signed in

```tsx
import { UserButton, SignedIn, SignedOut } from '@sube.sh/sdk/react'

<UserButton />            // avatar, name, sign out
<SignedIn>…</SignedIn>    // renders only when signed in
```

## Deciding who gets in

Access is set on the platform, not in code. By default everyone on the
creator's email domain can enter. Use the `set_access` tool to change it — for
one person, a whole domain, or anyone with the link.

## What good looks like here

These are internal tools for a handful of colleagues, not consumer products.
Favour a single clear page over a navigation tree, show real data rather than
empty dashboards, and make the primary action obvious. Server Components by
default; reach for `'use client'` only when something genuinely needs
interactivity.
