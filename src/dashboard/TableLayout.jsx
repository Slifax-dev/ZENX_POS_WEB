import { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Modal } from '../screens/PromotionShared'
import { states, updateTables } from './tableState'
const colors = ['#269761', '#d97706', '#be488c', '#327dc8', '#c63d3d']
function read(key) {
  const data = JSON.parse(localStorage.getItem(key) || '[]')
  if (!Array.isArray(data)) throw Error('Table data cannot be read.')
  return data
}
export default function TableLayout({ pages }) {
  const user = useSelector((s) => s.auth.user)
  const scope = JSON.stringify([
    user.businessId || user.businessName,
    user.userId || user.id || user.userName || user.mobile,
  ])
  return (
    <Floor
      key={scope}
      storage={'zenx.tables.' + scope}
      billing={pages.find((p) => p.name === 'BillingScreen')}
    />
  )
}
function Floor({ storage, billing }) {
  const [rows, setRows] = useState(() => {
    try {
      return read(storage)
    } catch {
      return null
    }
  })
  const [filter, filterBy] = useState({})
  const [dialog, show] = useState(null)
  const [error, warn] = useState('')
  const table = rows?.find((t) => t.id === dialog?.id)
  const action = dialog?.action
  const close = () => {
    show(null)
    warn('')
  }
  const open = (action, t) => {
    warn('')
    show({ action, id: t?.id })
  }
  useEffect(() => {
    function sync(e) {
      if (e.key === storage || !e.key) {
        try {
          setRows(read(storage))
        } catch {
          setRows(null)
        }
        show(null)
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [storage])
  if (!rows)
    return (
      <p role="alert">
        Cannot read local table data. Check browser storage before continuing.
      </p>
    )
  function save(action, input = {}) {
    try {
      if (JSON.stringify(read(storage)) !== JSON.stringify(rows))
        throw Error('Tables changed in another tab. Reload before continuing.')
      const next = updateTables(
        rows,
        table?.id ||
          Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
        action,
        input
      )
      localStorage.setItem(storage, JSON.stringify(next))
      setRows(next)
      close()
      filterBy({})
    } catch (e) {
      warn(e.message)
    }
  }
  const visible = rows.filter((t) =>
    Object.entries(filter).every(([k, v]) => !v || String(t[k]) === v)
  )
  const possible = rows.filter(
    (t) => t.status === 'Available' && t.capacity >= table?.party?.guests
  )
  return (
    <>
      <p>
        Saved for this account in this browser only. Other terminals and billing
        carts are separate.
      </p>
      <div className="tools">
        <button className="primary" onClick={() => open('add')}>
          Add table
        </button>
        {['floor', 'capacity', 'ac', 'status'].map((k) => (
          <label key={k}>
            {k === 'ac' ? 'Cooling' : k}
            <select
              value={filter[k] || ''}
              onChange={(e) => filterBy({ ...filter, [k]: e.target.value })}
            >
              <option value="">All</option>
              {[...new Set(rows.map((t) => String(t[k])))].sort().map((v) => (
                <option key={v} value={v}>
                  {k === 'ac' ? (v === 'true' ? 'AC' : 'Non-AC') : v}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button onClick={() => filterBy({})}>Clear filters</button>
      </div>
      <div className="flex flex-wrap gap-3">
        {states.map((s, i) => (
          <span key={s} style={{ borderBottom: '3px solid ' + colors[i] }}>
            {s} · {rows.filter((t) => t.status === s).length}
          </span>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {visible.map((t) => (
          <button
            key={t.id}
            className="retail-panel p-4 text-left"
            style={{
              borderLeft: '5px solid ' + colors[states.indexOf(t.status)],
            }}
            onClick={() => open('manage', t)}
          >
            <strong>
              {t.floor} · {t.name}
            </strong>
            <div>
              {t.status} · {t.party?.guests || 0}/{t.capacity} seats ·{' '}
              {t.ac ? 'AC' : 'Non-AC'}
            </div>
            {t.party && (
              <div>
                {t.party.guest} {t.party.waiter}{' '}
                {t.party.time?.replace('T', ' ')}
              </div>
            )}
          </button>
        ))}
      </div>
      {!visible.length && (
        <p>
          {rows.length
            ? 'No matching tables.'
            : 'Add your first table to start seating guests.'}
        </p>
      )}
      {dialog && (
        <Modal
          title={
            table
              ? table.floor + ' · ' + table.name + ' · ' + table.status
              : 'Add table'
          }
          close={close}
        >
          {error && <p role="alert">{error}</p>}
          {action === 'manage' ? (
            <div className="tools">
              {['Available', 'Reserved'].includes(table.status) && (
                <button onClick={() => open('seat', table)}>Seat guests</button>
              )}
              {table.status === 'Available' ? (
                <>
                  <button onClick={() => open('reserve', table)}>
                    Reserve
                  </button>
                  <button onClick={() => open('edit', table)}>
                    Edit table
                  </button>
                  <button onClick={() => save('maintenance')}>
                    Maintenance
                  </button>
                  <button
                    onClick={() =>
                      confirm('Delete this table?') && save('delete')
                    }
                  >
                    Delete
                  </button>
                </>
              ) : (
                <>
                  {table.status === 'Occupied' && (
                    <button onClick={() => save('ready')}>Ready to Bill</button>
                  )}
                  {table.status === 'Ready to Bill' && (
                    <>
                      <button onClick={() => save('reopen')}>Reopen</button>
                      {billing && (
                        <Link className="link" to={billing.path}>
                          Open billing
                        </Link>
                      )}
                    </>
                  )}
                  {table.party && (
                    <button onClick={() => open('shift', table)}>
                      Shift table
                    </button>
                  )}
                  <button
                    onClick={() =>
                      confirm('Release this table and clear party details?') &&
                      save('release')
                    }
                  >
                    {table.status === 'Reserved'
                      ? 'Cancel reservation'
                      : 'Release table'}
                  </button>
                </>
              )}
            </div>
          ) : (
            <form
              className="tools"
              onSubmit={(e) => {
                e.preventDefault()
                save(action, Object.fromEntries(new FormData(e.currentTarget)))
              }}
            >
              {['add', 'edit'].includes(action) ? (
                <>
                  <label>
                    Table
                    <input
                      name="name"
                      required
                      maxLength={32}
                      defaultValue={table?.name}
                    />
                  </label>
                  <label>
                    Floor
                    <input
                      name="floor"
                      required
                      maxLength={32}
                      defaultValue={table?.floor || 'Ground'}
                    />
                  </label>
                  <label>
                    Seats
                    <input
                      name="capacity"
                      required
                      type="number"
                      min="1"
                      max="1000"
                      defaultValue={table?.capacity || 4}
                    />
                  </label>
                  <label>
                    <input
                      name="ac"
                      type="checkbox"
                      defaultChecked={table?.ac}
                    />{' '}
                    AC
                  </label>
                </>
              ) : action === 'shift' ? (
                <label>
                  Destination
                  <select required name="target">
                    <option value="">
                      {possible.length
                        ? 'Choose table'
                        : 'No available table with enough seats'}
                    </option>
                    {possible.map((t) => (
                      <option value={t.id} key={t.id}>
                        {t.floor} · {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <>
                  <label>
                    Guest
                    <input
                      name="guest"
                      maxLength={60}
                      required={action === 'reserve'}
                      defaultValue={table.party?.guest}
                    />
                  </label>
                  <label>
                    Guests
                    <input
                      type="number"
                      name="guests"
                      min="1"
                      max={table.capacity}
                      required
                      defaultValue={table.party?.guests || 1}
                    />
                  </label>
                  <label>
                    Waiter
                    <input
                      name="waiter"
                      maxLength={60}
                      defaultValue={table.party?.waiter}
                    />
                  </label>
                  {action === 'reserve' && (
                    <label>
                      Reservation time
                      <input name="time" type="datetime-local" required />
                    </label>
                  )}
                </>
              )}
              <button className="primary">Save</button>
            </form>
          )}
        </Modal>
      )}
    </>
  )
}
