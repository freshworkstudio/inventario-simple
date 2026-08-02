import { db, desc, eq } from '@sube.sh/sdk/db'
import { UserButton } from '@sube.sh/sdk/react'
import { requireUser } from '@sube.sh/sdk/server'
import { items, movements } from '@/src/db/schema'

/**
 * The ledger, newest first.
 *
 * This is not a report generated from the stock — it is the stock. Every number
 * on the shelf page is a sum of these rows, so this page is the only place the
 * app keeps a fact, and it is append-only: nothing here is ever edited, which
 * is what makes "quién sacó las cajas" answerable a month later.
 */
export default async function Ledger() {
  await requireUser()

  const rows = await db
    .select({
      id: movements.id,
      delta: movements.delta,
      reason: movements.reason,
      byName: movements.byName,
      at: movements.at,
      name: items.name,
      unit: items.unit,
    })
    .from(movements)
    .innerJoin(items, eq(items.id, movements.itemId))
    .orderBy(desc(movements.at))
    .limit(200)

  return (
    <main className="floor">
      <header className="floor-head">
        <div>
          <span className="label">Inventario simple</span>
          <h1>Movimientos</h1>
        </div>
        <UserButton />
      </header>

      <p className="foot" style={{ margin: '-12px 0 28px' }}>
        Últimos 200. <a href="/">Volver a la bodega</a>.
      </p>

      <ul className="ledger">
        {rows.length === 0 && <p className="empty">Todavía no entra ni sale nada.</p>}

        {rows.map((row) => (
          <li key={row.id}>
            <span className={row.delta < 0 ? 'delta out' : 'delta in'}>
              {row.delta > 0 ? `+${row.delta}` : row.delta}
            </span>

            <span className="what">
              <strong>{row.name}</strong>
              <span>
                {row.byName}
                {row.reason ? ` · ${row.reason}` : ''}
              </span>
            </span>

            <time dateTime={new Date(row.at).toISOString()}>{when(row.at)}</time>
          </li>
        ))}
      </ul>
    </main>
  )
}

function when(at: Date): string {
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Santiago',
  }).format(new Date(at))
}
