import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  ArrowLeftRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Download,
  Percent,
  Printer,
  Receipt,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { changeMethod } from '../api/axiosInstance'
import {
  closed,
  today,
  displayDate,
  money,
  useAction,
  useData,
  result,
} from './operations'
import { Status } from './Tables'
import { inputDate, reportRows, reportCsv } from './dayCloseReport'
import './DayClose.css'

function Section({ icon: Icon, title, children }) {
  return (
    <section className="eod-section retail-panel">
      <h3>
        <Icon size={19} />
        {title}
      </h3>
      {children}
    </section>
  )
}

function Breakdown({ columns, rows, total, title }) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table>
        {title && <caption>{title}</caption>}
        <thead>
          <tr>
            {columns.map((label) => (
              <th scope="col" key={label}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, i) => (
              <tr key={i}>
                {row.map((value, j) => (
                  <td key={j}>{value}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length}>No records</td>
            </tr>
          )}
        </tbody>
        {total && (
          <tfoot>
            <tr>
              {total.map((value, i) => (
                <td key={i}>{value}</td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

function Report({ data, rows }) {
  const trend = Number(data.salesPercentage || 0)
  const Trend = trend < 0 ? TrendingDown : TrendingUp
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="retail-panel eod-stat">
          <Banknote className="bg-emerald-500/15 text-[var(--green)]" />
          <div>
            Total sales
            <small style={{ color: trend < 0 ? 'var(--red)' : 'var(--green)' }}>
              <Trend size={15} />
              {Math.abs(trend)}% vs yesterday
            </small>
          </div>
          <b>{money(data.totalSales)}</b>
        </div>
        <div className="retail-panel eod-stat">
          <Receipt className="bg-blue-500/15 text-[var(--blue)]" />
          <div>
            Total bills<small>Bills processed today</small>
          </div>
          <b>{Number(data.totalBills || 0).toLocaleString('en-IN')}</b>
        </div>
      </div>
      <Section icon={CreditCard} title="Payment Summary">
        <Breakdown
          columns={['Payment Mode', 'Payment Amount']}
          rows={rows.payment}
        />
      </Section>
      <Section icon={Percent} title="GST Summary">
        <Breakdown
          columns={['Tax %', 'Taxable', 'Tax', 'Total']}
          rows={rows.gst}
          total={rows.gstTotal}
        />
      </Section>
      <Section icon={Users} title="User Summary">
        <Breakdown columns={['User', 'Bills', 'Sales']} rows={rows.users} />
      </Section>
      <Section icon={ArrowLeftRight} title="Income & Expenses">
        <div className="grid gap-4 md:grid-cols-2">
          <Breakdown
            title="Income"
            columns={['Name', 'Amount']}
            rows={rows.income}
            total={rows.incomeTotal}
          />
          <Breakdown
            title="Expenses"
            columns={['Name', 'Amount']}
            rows={rows.expenses}
            total={rows.expenseTotal}
          />
        </div>
      </Section>
      <Section icon={Wallet} title="Collection">
        <Breakdown
          columns={['Description', 'Amount']}
          rows={rows.collection}
          total={rows.net}
        />
      </Section>
    </>
  )
}

export function DayClose() {
  const location = useLocation()
  return <DayReport key={location.key} initial={location.state?.initialDate} />
}

function DayReport({ initial }) {
  const business = useSelector((s) => s.auth.user?.businessName)
  const [date, setDate] = useState(() => inputDate(initial) || today())
  const [confirming, setConfirming] = useState(false)
  const valid = !!inputDate(date) && date <= today()
  const label = displayDate(date)
  const report = useData(valid && api.zenxposGetDayCloseReport, { date: label })
  const pending = useData(api.zenxposGetPendingDayCloses)
  const dates = (pending.data?.pendingDates || [])
    .map(inputDate)
    .filter(Boolean)
    .sort()
  const first = dates[0]
  const { busy, run } = useAction()
  const data = report.data
  const rows = data && reportRows(data, money)
  const done = closed(data?.dayClosed)
  const canClose =
    valid &&
    data &&
    !done &&
    !busy &&
    !pending.loading &&
    !pending.error &&
    !(first && first < date)
  const name = data?.businessDetails?.name || business || 'Business'
  function refresh() {
    report.refresh()
    pending.refresh()
  }
  function submit() {
    if (!canClose || !confirming) return
    setConfirming(false)
    run(async () => {
      await result(changeMethod(api.zenxposDayClose, { date: label }))
      toast.success('Day ' + label + ' closed successfully.')
      refresh()
    })
  }
  function csv() {
    const text = reportCsv(rows, [
      [name],
      ['Day Close (EOD Report)'],
      ['Date', label],
      ['Total Sales', money(data.totalSales)],
      ['Total Bills', data.totalBills || 0],
      ['Net Collection', rows.net[1]],
    ])
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([text], { type: 'text/csv;charset=utf-8' })
    )
    a.download = 'DayClose_' + label + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  function print(pdf) {
    if (pdf) toast.info('Select Save as PDF in the print dialog.')
    const previous = document.title
    document.title = 'DayClose_' + label
    try {
      window.print()
    } finally {
      document.title = previous
    }
  }
  return (
    <section className="pos-page eod">
      <div className="tools no-print">
        <input
          type="date"
          aria-label="Business date"
          value={date}
          max={today()}
          disabled={busy}
          onChange={(e) => setDate(e.target.value)}
        />
        <button disabled={busy} aria-label="Refresh report" onClick={refresh}>
          <RefreshCw size={17} />
        </button>
        <details
          className="relative"
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.open = false
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget))
              e.currentTarget.open = false
          }}
        >
          <summary className="link flex cursor-pointer items-center gap-2">
            <Download size={16} />
            Export
            <ChevronDown size={14} />
          </summary>
          <div className="absolute right-0 z-10 mt-2 grid w-36 gap-1 rounded-xl bg-[var(--dropdown-bg)] p-2 shadow-xl">
            <button
              disabled={!data || busy}
              onClick={(e) => {
                e.currentTarget.closest('details').open = false
                csv()
              }}
            >
              CSV
            </button>
            <button
              disabled={!data || busy}
              onClick={(e) => {
                e.currentTarget.closest('details').open = false
                print(true)
              }}
            >
              PDF
            </button>
          </div>
        </details>
        <button
          className="flex items-center gap-2"
          disabled={!data || busy}
          onClick={() => print(false)}
        >
          <Printer size={16} />
          Print
        </button>
      </div>
      <Status query={pending} />
      {first && (
        <button
          className="eod-pending"
          disabled={busy}
          onClick={() => setDate(first)}
        >
          Not closed yet: {dates.map(displayDate).join(', ')}. Open{' '}
          {displayDate(first)} and close it first.
        </button>
      )}
      <div className="hidden print:block">{name}</div>
      <div className="flex flex-wrap items-center gap-3">
        <h2>Day Close (EOD Report)</h2>
        {done && (
          <b className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs">
            DAY CLOSED
          </b>
        )}
        {valid && (
          <span className="ml-auto text-sm font-medium">Date: {label}</span>
        )}
      </div>
      {!valid && (
        <p role="alert">Choose a date on or before {displayDate(today())}.</p>
      )}
      <Status query={report} />
      {valid && !report.loading && !report.error && !data && (
        <p>No report found.</p>
      )}
      {data && <Report data={data} rows={rows} />}

      {/* Day Close action bar — Tailwind + theme variables */}
      <div className="no-print sticky bottom-0 z-10 mt-4 bg-gradient-to-t from-[var(--page-bg)] via-[var(--page-bg)]/90 to-transparent pt-4">
        <div
          className="flex flex-col gap-3 rounded-2xl border p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between"
          style={{
            background: 'var(--card-bg)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-color)',
          }}
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {done
                ? 'This day has been closed.'
                : canClose
                  ? 'All set. You can close the day now.'
                  : 'Day close is not available right now.'}
            </p>
            <p className="text-xs" style={{ color: 'var(--muted-color)' }}>
              {label}
            </p>
          </div>
          <button
            disabled={!canClose}
            onClick={() => setConfirming(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100"
            style={{ background: 'var(--action)' }}
          >
            <CheckCircle2 size={18} />
            {busy ? 'Closing...' : done ? 'Day Closed' : 'Day Close'}
          </button>
        </div>
      </div>

      {confirming && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal()
          }}
          onCancel={() => setConfirming(false)}
          aria-labelledby="confirm-day-close"
          className="retail-dialog m-auto w-[min(92vw,420px)] space-y-5 rounded-2xl p-6 backdrop:bg-slate-950/55"
        >
          <div className="flex items-center gap-3">
            <CalendarDays />
            <h2 id="confirm-day-close">Confirm Day Close</h2>
            <button
              className="ml-auto"
              aria-label="Close"
              onClick={() => setConfirming(false)}
            >
              <X size={16} />
            </button>
          </div>
          <p>
            Close the day for <b>{label}</b>? This action cannot be undone.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              className="rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:brightness-110"
              style={{
                background: 'var(--input-bg)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-color)',
              }}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
            <button
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: 'var(--red)' }}
              disabled={!canClose}
              onClick={submit}
            >
              Close Day
            </button>
          </div>
        </dialog>
      )}
    </section>
  )
}