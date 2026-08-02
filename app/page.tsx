import { asc, db, eq, sql } from '@sube.sh/sdk/db'
import { UserButton } from '@sube.sh/sdk/react'
import { requireUser } from '@sube.sh/sdk/server'
import { revalidatePath } from 'next/cache'
import { items, movements } from '@/src/db/schema'

/**
 * The shelf: everything the warehouse holds and how much is left.
 *
 * Nothing on this page stores a count. The number beside each item is the sum
 * of its movements, computed on read, which is why two people taking the last
 * boxes at the same time cannot lose one of the withdrawals.
 */
/**
 * What both buttons actually do, at module scope and deliberately not marked
 * `'use server'`.
 *
 * An inline Server Action is lifted out of the component into its own compiled
 * function, so it cannot see the other functions declared beside it — a nested
 * helper that is also an action reads as `move is not defined` at runtime, and
 * only at runtime. Shared logic between two actions belongs out here.
 */
async function move(formData: FormData, sign: 1 | -1): Promise<void> {
  // A Server Action is its own entry point: being rendered inside a page that
  // called requireUser() does not protect it.
  const who = await requireUser()

  const itemId = String(formData.get('itemId') ?? '')
  const quantity = Math.trunc(Number(formData.get('quantity')))
  const reason = String(formData.get('reason') ?? '').trim()

  if (itemId === '' || !Number.isFinite(quantity) || quantity <= 0) return

  await db.insert(movements).values({
    itemId,
    delta: sign * quantity,
    reason: reason || null,
    byName: who.name ?? who.email,
  })

  revalidatePath('/')
}

export default async function Shelf() {
  const user = await requireUser()
  const shelf = await stock()

  /**
   * Taking and putting back are two actions, not one reading a value off the
   * button that was pressed.
   *
   * `<button type="submit" name="direction" value="out">` inside a form with a
   * Server Action looks like it works and mostly does — until the page is
   * hydrated. Before React takes over, the browser submits natively and includes
   * the button that was pressed; after, React builds the FormData itself and the
   * submitter's name and value are gone. The same click then takes stock out or
   * silently does nothing depending on how fast the page loaded.
   *
   * `formAction` is the supported way to give each button its own destination,
   * and the quantity and reason inputs stay shared between them.
   */
  async function takeOut(formData: FormData) {
    'use server'

    await move(formData, -1)
  }

  async function putIn(formData: FormData) {
    'use server'

    await move(formData, 1)
  }

  async function addItem(formData: FormData) {
    'use server'

    await requireUser()

    const name = String(formData.get('name') ?? '').trim()
    const unit = String(formData.get('unit') ?? '').trim()
    const minimum = Math.max(0, Math.trunc(Number(formData.get('minimum')) || 0))

    if (name === '') return

    await db.insert(items).values({ name, unit: unit || 'unidades', minimum })
    revalidatePath('/')
  }

  const short = shelf.filter((row) => row.minimum > 0 && row.stock <= row.minimum)

  return (
    <main className="floor">
      <header className="floor-head">
        <div>
          <span className="label">Inventario simple</span>
          <h1>Bodega</h1>
        </div>
        <UserButton />
      </header>

      {short.length > 0 && (
        <p className="short-note">
          Bajo el mínimo: {short.map((row) => row.name).join(', ')}.
        </p>
      )}

      <ul className="shelf">
        {shelf.length === 0 && (
          <p className="empty">La bodega está vacía. Agrega lo primero más abajo.</p>
        )}

        {shelf.map((row) => (
          <li key={row.id} className={rowClass(row)}>
            <div className="count">
              <span className="qty">{row.stock}</span>
              <span className="unit">{row.unit}</span>
            </div>

            <div className="what">
              <strong>{row.name}</strong>
              <span>
                {row.minimum > 0 ? `mínimo ${row.minimum} · ` : ''}
                {row.lastAt ? `último movimiento ${when(row.lastAt)}` : 'sin movimientos'}
              </span>
            </div>

            <form action={takeOut} className="move">
              <input type="hidden" name="itemId" value={row.id} />
              <input
                name="quantity"
                type="number"
                min="1"
                step="1"
                defaultValue={1}
                aria-label={`Cantidad de ${row.name}`}
              />
              <input name="reason" placeholder="Para qué" aria-label="Motivo" />
              <button type="submit" className="out">
                Sacar
              </button>
              <button type="submit" formAction={putIn} className="in">
                Reponer
              </button>
            </form>
          </li>
        ))}
      </ul>

      <section>
        <h2>Agregar algo nuevo</h2>

        <form action={addItem} className="new">
          <label className="field grow">
            <span className="label">Qué es</span>
            <input name="name" required placeholder="Resma carta 500 hojas" />
          </label>

          <label className="field">
            <span className="label">Unidad</span>
            <input name="unit" placeholder="unidades" />
          </label>

          <label className="field narrow">
            <span className="label">Mínimo</span>
            <input name="minimum" type="number" min="0" step="1" defaultValue={0} />
          </label>

          <button type="submit" className="primary">
            Agregar
          </button>
        </form>
      </section>

      <p className="foot">
        Sesión de {user.name ?? user.email}. Todo lo que entra y sale queda en{' '}
        <a href="/movimientos">movimientos</a>.
      </p>
    </main>
  )
}

/**
 * Stock as a sum, in one query.
 *
 * The left join keeps items that have never moved — they read zero, which is
 * true, rather than disappearing from the shelf. Grouping by the primary key
 * is enough for Postgres to let the other columns through.
 */
async function stock() {
  return db
    .select({
      id: items.id,
      name: items.name,
      unit: items.unit,
      minimum: items.minimum,
      stock: sql<number>`coalesce(sum(${movements.delta}), 0)::int`,
      lastAt: sql<Date | null>`max(${movements.at})`,
    })
    .from(items)
    .leftJoin(movements, eq(movements.itemId, items.id))
    .groupBy(items.id)
    .orderBy(asc(items.name))
}

/**
 * A negative stock is not blocked on purpose: it means the shelf and the book
 * disagree, and hiding that behind a validation error only moves the problem
 * to the day somebody needs the item. Shown in red, it is the one thing on
 * this page worth walking over to check.
 */
function rowClass(row: { stock: number; minimum: number }): string {
  if (row.stock < 0) return 'item wrong'
  if (row.minimum > 0 && row.stock <= row.minimum) return 'item short'

  return 'item'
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
