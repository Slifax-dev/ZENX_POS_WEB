// Turn the API's one-row-per-payment-mode response into one row per date.
// Only modes present in the result are shown, ordered by the API's options.
export function buildPaymentCrossTab(
  rows = [],
  paymentModes = [],
  totalCollection
) {
  const normalized = (value) =>
    String(value ?? '')
      .trim()
      .toLowerCase()
  const observed = new Map()

  rows.forEach((row) => {
    const label = String(row.paymentMode ?? 'Other')
    const id = row.paymentModeId ?? row.paymentModeID
    const key = id != null ? `id:${id}` : `label:${normalized(label)}`
    if (!observed.has(key)) observed.set(key, { key, label, id })
  })

  const orderedModes = []
  paymentModes.forEach((option) => {
    const match = [...observed.values()].find(
      (mode) =>
        (mode.id != null && String(mode.id) === String(option.value)) ||
        normalized(mode.label) === normalized(option.label)
    )
    if (match && !orderedModes.includes(match)) orderedModes.push(match)
  })
  observed.forEach((mode) => {
    if (!orderedModes.includes(mode)) orderedModes.push(mode)
  })

  const columns = [
    { key: 'id', label: 'S.No', width: 55 },
    { key: 'date', label: 'Date', width: 145 },
    ...orderedModes.map((mode, index) => ({
      key: `paymentMode_${index}`,
      label: mode.label.toUpperCase(),
      width: 130,
      modeKey: mode.key,
    })),
    { key: 'rowTotal', label: 'Total', width: 145 },
  ]

  const columnByMode = new Map(
    orderedModes.map((mode, index) => [mode.key, `paymentMode_${index}`])
  )
  const dates = new Map()
  rows.forEach((row) => {
    const label = String(row.paymentMode ?? 'Other')
    const id = row.paymentModeId ?? row.paymentModeID
    const modeKey = id != null ? `id:${id}` : `label:${normalized(label)}`
    const date = String(row.date ?? '')
    if (!dates.has(date)) {
      const emptyModeCells = Object.fromEntries(
        orderedModes.map((_, index) => [`paymentMode_${index}`, '-'])
      )
      dates.set(date, { ...emptyModeCells, date, rowTotal: 0 })
    }
    const pivotRow = dates.get(date)
    const amount = Number(row.totalCollection) || 0
    const columnKey = columnByMode.get(modeKey)
    if (columnKey)
      pivotRow[columnKey] = (Number(pivotRow[columnKey]) || 0) + amount
    pivotRow.rowTotal += amount
  })

  const pivotRows = [...dates.values()].map((row, index) => ({
    ...row,
    id: index + 1,
  }))
  const calculatedTotal = pivotRows.reduce((sum, row) => sum + row.rowTotal, 0)
  const totals = {
    // Keep the summary row's amounts without repeating "Total" in two cells.
    date: '',
    rowTotal: Number.isFinite(Number(totalCollection))
      ? Number(totalCollection)
      : calculatedTotal,
  }
  orderedModes.forEach((_, index) => {
    const key = `paymentMode_${index}`
    totals[key] = pivotRows.reduce(
      (sum, row) => sum + (Number(row[key]) || 0),
      0
    )
  })
  return { columns, rows: pivotRows, totals }
}
