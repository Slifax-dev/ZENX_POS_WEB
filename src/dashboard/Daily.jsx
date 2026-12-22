import { useState } from 'react'
import { addDays, format } from 'date-fns'
import { businessToday } from '../utils/serverClock'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import {
  closed,
  today,
  displayDate,
  money,
  useAction,
  useData,
  result,
  active,
} from './operations'
import { Table, Status, Pager } from './Tables'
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

export function Expenses() {
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState({
    fromDate: '',
    toDate: '',
    status: '',
    expenseHeadId: '',
    expenseType: '',
  })
  const heads = useData(api.zenxposGetExpenseHeads, active)
  const day = useData(api.zenxposGetDayCloseReport, {
    date: displayDate(today()),
  })
  const min = closed(day.data?.dayClosed)
    ? format(addDays(businessToday(), 1), 'yyyy-MM-dd')
    : undefined
  const query = useData(api.zenxposGetExpense, { ...filter, page, perPage: 10 })
  const { busy, run } = useAction()
  const options = heads.data?.expenseHeads?.map((h) => (
    <option key={h.id} value={h.id}>
      {h.expenseHead}
    </option>
  ))
  function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form))
    if (!f.remarks.trim()) return toast.error('Enter remarks')
    run(async () => {
      await result(
        postMethod(api.zenxposAddExpense, {
          ...f,
          expenseHeadId: Number(f.expenseHeadId),
          expenseType: Number(f.expenseType),
          transactionDate: displayDate(f.transactionDate),
          amount: Number(f.amount),
        })
      )
      form.reset()
      setPage(1)
      query.refresh()
      toast.success('Entry saved')
    })
  }
  return (
    <>
      <Status query={heads} />
      <Status query={day} />
      <form onSubmit={submit}>
        <label>
          Head
          <select required name="expenseHeadId">
            <option value="">Select</option>
            {options}
          </select>
        </label>
        <label>
          Type
          <select name="expenseType" defaultValue="2">
            <option value="1">In</option>
            <option value="2">Out</option>
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            name="transactionDate"
            required
            key={min}
            min={min}
            defaultValue={min || today()}
          />
        </label>
        <label>
          Amount
          <input name="amount" type="number" min="0.01" step="0.01" required />
        </label>
        <label>
          Remarks
          <input name="remarks" required />
        </label>
        <button className="primary" disabled={busy || !day.data}>
          Save entry
        </button>
      </form>
      <h3>Transactions</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = Object.fromEntries(new FormData(e.currentTarget))
          setFilter({
            ...f,
            fromDate: displayDate(f.fromDate),
            toDate: displayDate(f.toDate),
          })
          setPage(1)
          query.refresh()
        }}
      >
        <label>
          From
          <input type="date" name="fromDate" />
        </label>
        <label>
          To
          <input type="date" name="toDate" />
        </label>
        <label>
          Head
          <select name="expenseHeadId">
            <option value="">All</option>
            {options}
          </select>
        </label>
        <label>
          Type
          <select name="expenseType">
            <option value="">All</option>
            <option value="1">In</option>
            <option value="2">Out</option>
          </select>
        </label>
        <label>
          Status
          <select name="status">
            <option value="">All</option>
            <option value="1">Active</option>
            <option value="0">Cancelled</option>
          </select>
        </label>
        <button>Filter</button>
      </form>
      <Status query={query} />
      {query.data && (
        <Table
          rows={query.data.expenses?.map((r) => ({
            ...r,
            type: Number(r.expenseType) === 1 ? 'In' : 'Out',
          }))}
          columns={{
            transactionDate: 'Date',
            type: 'Type',
            expenseHeadName: 'Head',
            amount: 'Amount',
            remarks: 'Remarks',
          }}
          actions={(r) =>
            Number(r.status) === 1 ? (
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm('Cancel entry for ' + money(r.amount) + '?'))
                    run(async () => {
                      await result(
                        postMethod(api.zenxposCancelExpense, { id: r.id })
                      )
                      query.refresh()
                    })
                }}
              >
                Cancel
              </button>
            ) : (
              'Cancelled'
            )
          }
        />
      )}
      <Pager page={page} setPage={setPage} info={query.data?.pagination} />
    </>
  )
}
