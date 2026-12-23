export const states = [
  'Available',
  'Occupied',
  'Reserved',
  'Ready to Bill',
  'Maintenance',
]
export function updateTables(rows, id, action, input = {}) {
  const table = rows.find((t) => t.id === id)
  const empty = { status: 'Available', party: null }
  if (action === 'add' || action === 'edit') {
    const name = input.name.trim(),
      floor = input.floor.trim(),
      capacity = Number(input.capacity)
    if (
      !name ||
      !floor ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 1000
    )
      throw Error('Enter a table, floor and capacity.')
    if (
      rows.some(
        (t) =>
          t.id !== id &&
          t.name.toLowerCase() === name.toLowerCase() &&
          t.floor.toLowerCase() === floor.toLowerCase()
      )
    )
      throw Error('Table already exists on this floor.')
    if (action === 'edit' && table?.status !== 'Available')
      throw Error('Release this table first.')
    const next = { id, name, floor, capacity, ac: !!input.ac, ...empty }
    return action === 'add'
      ? [...rows, next]
      : rows.map((t) => (t.id === id ? next : t))
  }
  if (!table) throw Error('Table no longer exists.')
  const allowed = {
    Available: ['reserve', 'seat', 'maintenance', 'delete'],
    Occupied: ['ready', 'shift', 'release'],
    Reserved: ['seat', 'shift', 'release'],
    'Ready to Bill': ['release', 'shift', 'reopen'],
    Maintenance: ['release'],
  }
  if (!allowed[table.status]?.includes(action))
    throw Error('Action unavailable for this table.')
  if (action === 'delete') return rows.filter((t) => t.id !== id)
  if (action === 'shift') {
    const target = rows.find((t) => t.id === input.target)
    if (target?.status !== 'Available' || target.capacity < table.party.guests)
      throw Error('Choose a free table with enough seats.')
    return rows.map((t) =>
      t === target
        ? { ...t, status: table.status, party: table.party }
        : t === table
        ? { ...t, ...empty }
        : t
    )
  }
  let patch
  if (action === 'seat' || action === 'reserve') {
    const guests = Number(input.guests),
      reserved = action === 'reserve'
    if (!Number.isInteger(guests) || guests < 1 || guests > table.capacity)
      throw Error('Check party size.')
    if (
      reserved &&
      (!input.guest?.trim() || !(Date.parse(input.time) > Date.now()))
    )
      throw Error('Enter a guest and a future reservation time.')
    patch = {
      status: reserved ? 'Reserved' : 'Occupied',
      party: {
        guests,
        guest: input.guest.trim(),
        waiter: input.waiter.trim(),
        time: reserved ? input.time : '',
      },
    }
  } else
    patch =
      action === 'release'
        ? empty
        : {
            status: {
              ready: 'Ready to Bill',
              maintenance: 'Maintenance',
              reopen: 'Occupied',
            }[action],
          }
  return rows.map((t) => (t.id === id ? { ...t, ...patch } : t))
}
