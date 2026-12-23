import { useEffect, useRef, useState } from 'react'
import { addDays, format } from 'date-fns'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { businessToday } from '../utils/serverClock'
import {
  active,
  closed,
  displayDate,
  money,
  result,
  today,
  useAction,
  useData,
} from './operations'
import { Status, Table } from './Tables'
import './Expenses.css'

const entryColumns = {
  serial: 'S.No',
  transactionDate: 'Date',
  type: 'In/Out',
  amount: 'Amount',
  expenseHeadName: 'Expense Head',
  remarks: 'Remarks',
  state: 'Status',
}
const headColumns = {
  serial: 'S.No',
  expenseHead: 'Expense Head',
  state: 'Status',
}
const fields = (form) => Object.fromEntries(new FormData(form))

function download(rows, columns, title) {
  const quote = (value) => {
    const s = String(value ?? '')
    return (
      '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
    )
  }
  const csv = [
    Object.values(columns),
    ...rows.map((row) => Object.keys(columns).map((k) => row[k])),
  ]
    .map((line) => line.map(quote).join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })
  )
  a.download = title + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function Pages({ page, go, last }) {
  if (!(last > 1) && page === 1) return null
  const start = Math.max(1, Math.min(page - 2, last - 4))
  return (
    <nav aria-label="Expense pages" className="tools">
      <button disabled={page === 1} onClick={() => go(1)}>
        First
      </button>
      <button disabled={page === 1} onClick={() => go(page - 1)}>
        Back
      </button>
      {Array.from({ length: Math.min(last, 5) }, (_, i) => start + i).map(
        (n) => (
          <button
            key={n}
            aria-current={page === n ? 'page' : undefined}
            className={page === n ? 'primary' : ''}
            onClick={() => go(n)}
          >
            {n}
          </button>
        )
      )}
      <button disabled={page >= last} onClick={() => go(page + 1)}>
        Next
      </button>
      <button disabled={page >= last} onClick={() => go(last)}>
        Last
      </button>
    </nav>
  )
}

function HeadDialog({ record, close, saved }) {
  const ref = useRef(null)
  const [error, setError] = useState('')
  const { busy, run } = useAction()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  function submit(e) {
    e.preventDefault()
    const f = fields(e.currentTarget)
    const expenseHead = f.expenseHead.trim()
    if (!expenseHead) return toast.error('Please enter expenses head')
    if (!/^[A-Za-z\s]+$/.test(expenseHead))
      return toast.error('Use letters and spaces only')
    run(async () => {
      const payload = { expenseHead, status: Number(f.status) }
      if (record.id) payload.id = record.id
      try {
        await result(
          postMethod(
            record.id
              ? api.zenxposUpdateExpenseHead
              : api.zenxposAddExpenseHead,
            payload
          )
        )
      } catch (e) {
        setError(
          e.response?.data?.message ||
            e.message ||
            'Unable to save expense head'
        )
        return
      }
      saved()
    })
  }
  return (
    <dialog
      className="expense-dialog"
      ref={ref}
      aria-labelledby="head-title"
      onCancel={(e) => (busy ? e.preventDefault() : close())}
    >
      <form onSubmit={submit} onChange={() => setError('')}>
        {error && <p role="alert">{error}</p>}
        <h3 id="head-title">{record.id ? 'Edit' : 'Add'} Expenses Head</h3>
        <label>
          Expenses Head
          <input
            required
            name="expenseHead"
            pattern="[A-Za-z ]*[A-Za-z][A-Za-z ]*"
            title="Use letters and spaces only"
            placeholder="Enter Expenses Head"
            defaultValue={record.expenseHead}
          />
        </label>
        <fieldset>
          <legend>Change Status</legend>
          <label>
            <input
              type="radio"
              name="status"
              value="1"
              defaultChecked={Number(record.status ?? 1) === 1}
            />
            Active
          </label>
          <label>
            <input
              type="radio"
              name="status"
              value="0"
              defaultChecked={Number(record.status) === 0}
            />
            In-Active
          </label>
        </fieldset>
        <div className="tools">
          <button className="primary" disabled={busy}>
            {record.id ? 'Update' : 'Save'}
          </button>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  )
}

function EntryForm({ heads, saved }) {
  const day = useData(api.zenxposGetDayCloseReport, {
    date: displayDate(today()),
  })
  const min = closed(day.data?.dayClosed)
    ? format(addDays(businessToday(), 1), 'yyyy-MM-dd')
    : undefined
  const { busy, run } = useAction()
  function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    const f = fields(form)
    const head = heads.find((h) => h.expenseHead === f.head.trim())
    if (!head) return toast.error('Select an active expense head')
    if (!Number.isSafeInteger(Number(f.amount)) || Number(f.amount) <= 0)
      return toast.error('Enter a positive whole amount')
    if (!f.remarks.trim()) return toast.error('Remark is required')
    run(async () => {
      await result(
        postMethod(api.zenxposAddExpense, {
          transactionDate: displayDate(f.date),
          expenseHeadId: head.id,
          expenseType: Number(f.type),
          amount: Number(f.amount),
          remarks: f.remarks.trim(),
        })
      )
      form.reset()
      saved()
    })
  }
  return (
    <form className="expense-add" onSubmit={submit}>
      <h3>Add Expense</h3>
      <Status query={day} />
      <label>
        Date
        <input
          key={min || today()}
          type="date"
          required
          name="date"
          min={min}
          defaultValue={min || today()}
        />
      </label>
      <label>
        Expense Head
        <select required name="head" defaultValue="">
          <option value="" disabled>Select expense head</option>
          {heads.map((head) => (
            <option key={head.id} value={head.expenseHead}>
              {head.expenseHead}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Expense Type</legend>
        <label>
          <input type="radio" name="type" value="1" />
          In
        </label>
        <label>
          <input type="radio" name="type" value="2" defaultChecked />
          Out
        </label>
      </fieldset>
      <label>
        Amount
        <input
          name="amount"
          required
          inputMode="numeric"
          pattern="[0-9]+"
          placeholder="Enter amount"
        />
      </label>
      <label>
        Remarks
        <textarea
          name="remarks"
          required
          rows="3"
          placeholder="Enter remarks..."
        />
      </label>
      <div className="tools">
        <button
          className="primary"
          disabled={busy || !day.data || !heads.length}
        >
          Save
        </button>
        <button type="reset" disabled={busy}>
          Clear
        </button>
      </div>
    </form>
  )
}

function CancelExpenseDialog({ expense, busy, close, confirm }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      className="expense-cancel-dialog"
      ref={ref}
      aria-labelledby="cancel-expense-title"
      onCancel={(e) => (busy ? e.preventDefault() : close())}
    >
      <h3 id="cancel-expense-title">Cancel expense?</h3>
      <p>
        Cancel the {money(expense.amount)} expense entry
        {expense.expenseHeadName ? ` for ${expense.expenseHeadName}` : ''}?
      </p>
      <div className="tools">
        <button type="button" disabled={busy} onClick={close}>Keep entry</button>
        <button type="button" className="primary" disabled={busy} onClick={confirm}>
          Cancel expense
        </button>
      </div>
    </dialog>
  )
}

export function Expenses({ name }) {
  const entry = name === 'ExpenseScreen'
  const initial = entry
    ? {
        fromDate: '',
        toDate: '',
        expenseType: '',
        expenseHeadId: '',
        status: '',
      }
    : { searchStr: '', status: '' }
  const [filter, setFilter] = useState(initial)
  const [page, go] = useState(1)
  const [record, edit] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const { busy, run } = useAction()
  const options = useData(entry ? api.zenxposGetExpenseHeads : null, active)
  const heads = options.data?.expenseHeads || []
  const query = useData(
    entry ? api.zenxposGetExpense : api.zenxposGetExpenseHeads,
    { ...filter, page, ...(entry ? { perPage: 10 } : {}) }
  )
  const info = query.data?.pagination
  const size = entry ? 10 : Number(info?.perPage || 10)
  const last = Number(
    (entry && info?.totalRecords
      ? Math.ceil(info.totalRecords / 10)
      : info?.lastPage ||
        info?.totalPages ||
        Math.ceil(info?.totalRecords / size)) || page
  )
  const rows = (query.data?.[entry ? 'expenses' : 'expenseHeads'] || []).map(
    (r, i) => ({
      ...r,
      serial: (page - 1) * size + i + 1,
      type: Number(r.expenseType) === 1 ? 'In' : 'Out',
      state:
        Number(r.status) === 1 ? 'Active' : entry ? 'Cancelled' : 'In-Active',
    })
  )
  const columns = entry ? entryColumns : headColumns
  function apply(next) {
    setFilter(next)
    go(1)
    query.refresh()
  }
  function search(e) {
    e.preventDefault()
    const f = fields(e.currentTarget)
    if (!entry) return apply(f)
    if (f.fromDate && f.toDate && f.fromDate > f.toDate)
      return toast.error('Check date range')
    const head = heads.find((h) => h.expenseHead === f.head.trim())
    if (f.head.trim() && !head) return toast.error('Select an expense head')
    apply({
      expenseHeadId: head?.id ?? '',
      expenseType: f.expenseType,
      status: f.status,
      fromDate: displayDate(f.fromDate),
      toDate: displayDate(f.toDate),
    })
  }
  function saved() {
    toast.success('Saved')
    edit(null)
    query.refresh()
  }
  function action(r) {
    if (!entry)
      return (
        <button
          disabled={busy}
          onClick={() =>
            run(async () =>
              edit(
                await result(
                  postMethod(api.zenxposGetExpenseHeadById, { id: r.id })
                )
              )
            )
          }
        >
          Edit
        </button>
      )
    if (Number(r.status) !== 1) return null
    return (
      <button
        disabled={busy}
        onClick={() => setCancelTarget(r)}
      >
        Cancel
      </button>
    )
  }
  const exports = (
    <div className="tools">
      <button
        disabled={!rows.length}
        onClick={() =>
          download(rows, columns, entry ? 'Expenses' : 'Expense Heads')
        }
      >
        Export CSV
      </button>
      <button disabled={!rows.length} onClick={() => window.print()}>
        Print / PDF
      </button>
    </div>
  )
  return (
    <div className={entry ? 'expense-layout entry' : 'expense-layout'}>
      <div className="expense-list">
        <div className="tools">
          <h3>{entry ? 'Manage Expenses' : 'Create Expenses Head'}</h3>
          {entry ? (
            exports
          ) : (
            <button
              disabled={busy}
              className="primary"
              onClick={() => edit({})}
            >
              + Expenses Head
            </button>
          )}
        </div>
        <Status query={options} />
        <datalist id="active-heads">
          {heads.map((h) => (
            <option key={h.id} value={h.expenseHead} />
          ))}
        </datalist>
        <form onSubmit={search} onReset={() => apply(initial)}>
          {entry ? (
            <>
              <label>
                Expenses Type
                <select name="expenseType">
                  <option value="">Both</option>
                  <option value="1">In</option>
                  <option value="2">Out</option>
                </select>
              </label>
              <label>
                Expenses Head
                <input
                  list="active-heads"
                  name="head"
                  placeholder="Search Expense Head"
                  autoComplete="off"
                />
              </label>
            </>
          ) : (
            <label>
              Expense Head
              <input
                type="search"
                name="searchStr"
                placeholder="Search by Expense Head Name"
              />
            </label>
          )}
          <label>
            Status
            <select name="status">
              <option value="">Both</option>
              <option value="1">Active</option>
              <option value="0">{entry ? 'Cancelled' : 'In-Active'}</option>
            </select>
          </label>
          {entry && (
            <>
              <label>
                From Date
                <input type="date" name="fromDate" />
              </label>
              <label>
                To Date
                <input type="date" name="toDate" />
              </label>
            </>
          )}
          <div className="expense-filter-actions">
            <button type="submit" className="primary">Search</button>
            <button type="reset">Reset</button>
          </div>
        </form>
        {!entry && exports}
        <Status query={query} />
        {query.data && (
          <>
            <Table
              columns={columns}
              rows={rows.map((r) => ({
                ...r,
                amount: money(r.amount),
                type: (
                  <span className={r.type === 'In' ? 'positive' : 'negative'}>
                    {r.type}
                  </span>
                ),
                state: (
                  <span
                    className={r.state === 'Active' ? 'positive' : 'negative'}
                  >
                    {r.state}
                  </span>
                ),
              }))}
              actions={action}
            />
            <Pages page={page} go={go} last={last} />
          </>
        )}
      </div>
      {entry && <EntryForm heads={heads} saved={saved} />}
      {cancelTarget && (
        <CancelExpenseDialog
          expense={cancelTarget}
          busy={busy}
          close={() => setCancelTarget(null)}
          confirm={() =>
            run(async () => {
              await result(
                postMethod(api.zenxposCancelExpense, { id: cancelTarget.id })
              )
              if (rows.length === 1 && page > 1 && filter.status === '1')
                go(page - 1)
              setCancelTarget(null)
              query.refresh()
              toast.success('Expense cancelled')
            })
          }
        />
      )}
      {record && (
        <HeadDialog record={record} close={() => edit(null)} saved={saved} />
      )}
    </div>
  )
}
