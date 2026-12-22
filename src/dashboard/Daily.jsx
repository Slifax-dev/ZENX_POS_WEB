import { useState } from 'react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { today, displayDate, money, useData } from './operations'
import { Table, Status } from './Tables'
import { buildPaymentCrossTab } from './paymentReport'

export function Payments() {
  const [filters, set] = useState(() => ({
    fromDate: displayDate(today()),
    toDate: displayDate(today()),
    paymentModeId: null,
    userId: null,
  }))
  const [detail, toggle] = useState(false)
  const query = useData(api.zenxposGetPaymentCollectionReport, {
    ...filters,
    page: 1,
    exportAll: true,
    crossTab: detail,
  })
  const { rows = [], totalCollection } = query.data || {}
  const options = query.data?.options || {}
  const [choices, setChoices] = useState({})
  const available = query.data ? options : choices
  const pivot = buildPaymentCrossTab(
    rows,
    options.paymentModes,
    totalCollection
  )
  const columns = detail
    ? { paymentMode: 'Payment mode', totalCollection: 'Collected' }
    : Object.fromEntries(pivot.columns.map((c) => [c.key, c.label]))
  const visible = detail
    ? rows
    : rows.length
    ? [...pivot.rows, { ...pivot.totals, date: 'Total' }]
    : []
  function download() {
    const quote = (v) => {
      const text = String(v ?? '')
      return (
        '"' +
        (/^[=+@-]/.test(text) ? "'" : '') +
        text.replaceAll('"', '""') +
        '"'
      )
    }
    const csv = [
      Object.values(columns),
      ...visible.map((r) => Object.keys(columns).map((k) => r[k])),
    ]
      .map((row) => row.map(quote).join(','))
      .join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
    )
    link.download =
      'payment-collection-' + filters.fromDate + '-' + filters.toDate + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <form
        key={JSON.stringify(filters)}
        onSubmit={(e) => {
          e.preventDefault()
          const f = Object.fromEntries(new FormData(e.currentTarget))
          if (f.fromDate > f.toDate) return toast.error('Check date range')
          setChoices(options)
          set({
            fromDate: displayDate(f.fromDate),
            toDate: displayDate(f.toDate),
            paymentModeId: f.mode || null,
            userId: f.user || null,
          })
          query.refresh()
        }}
      >
        <label>
          From
          <input
            name="fromDate"
            type="date"
            required
            defaultValue={displayDate(filters.fromDate)}
          />
        </label>
        <label>
          To
          <input
            name="toDate"
            type="date"
            required
            defaultValue={displayDate(filters.toDate)}
          />
        </label>
        <label>
          Payment mode
          <select name="mode" defaultValue={filters.paymentModeId || ''}>
            <option value="">All</option>
            {available.paymentModes?.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          User
          <select name="user" defaultValue={filters.userId || ''}>
            <option value="">All</option>
            {available.users?.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">Apply</button>
        <button
          type="button"
          onClick={() => {
            setChoices(options)
            toggle(!detail)
          }}
        >
          {detail ? 'By date' : 'By payment mode'}
        </button>
        <button type="button" disabled={!visible.length} onClick={download}>
          Export CSV
        </button>
        <button type="button" onClick={() => window.print()}>
          Print / PDF
        </button>
      </form>
      <Status query={query} />
      {query.data && (
        <>
          <div className="totals">
            {filters.fromDate} – {filters.toDate}
            <b>Collection {money(pivot.totals.rowTotal)}</b>
          </div>
          <Table columns={columns} rows={visible} />
        </>
      )}
    </>
  )
}
