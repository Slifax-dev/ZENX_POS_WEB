import Shortcuts from './Shortcuts'
import { iconUrl } from './icons'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Pie,
  PieChart,
} from 'recharts'
import { format, subDays } from 'date-fns'
import { businessNow } from '../utils/serverClock'
import { getMethod, postMethod } from '../api/axiosInstance'
import api from '../api/apiServices'

const money = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
const colors = ['#679eff', '#ab8cff', '#5bdfcd', '#7BA8E0', '#A8C5F0']
const panel = 'retail-panel min-w-0 p-4 sm:p-5'
function Comparison({ series }) {
  const [period, setPeriod] = useState('Weekly')
  const points = (series?.[period.toLowerCase()] || []).map((p) => ({
    ...p,
    value: Number(p.value) || 0,
  }))
  return (
    <section className={panel}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">Sales Comparison</h2>
        <div className="flex rounded-lg bg-black/20 p-1">
          {['Weekly', 'Monthly', 'Yearly'].map((key) => (
            <button
              key={key}
              aria-pressed={key === period}
              onClick={() => setPeriod(key)}
              className="rounded-md px-3 py-1.5 text-xs font-semibold text-[#c5d6ef] retail-period"
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      {points.length ? (
        <ResponsiveContainer width="100%" height={235}>
          <BarChart data={points}>
            <defs>
              <linearGradient id="sales" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#9276ff" />
                <stop offset="100%" stopColor="#5dc9ff" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="rgba(255,255,255,.15)"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              fontSize={12}
              tick={{ fill: '#b7c8e1' }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              fontSize={12}
              tick={{ fill: '#b7c8e1' }}
              tickFormatter={(v) =>
                '₹' + v.toLocaleString('en-IN', { notation: 'compact' })
              }
            />
            <Tooltip
              formatter={(v) => [money(v), 'Sales']}
              cursor={{ fill: 'rgba(255,255,255,.06)' }}
            />
            <Bar
              isAnimationActive={false}
              dataKey="value"
              fill="url(#sales)"
              maxBarSize={42}
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <p className="grid h-56 place-items-center text-[#c5d6ef]">
          No sales for this period.
        </p>
      )}
    </section>
  )
}

function Collections({ rows = [] }) {
  const payments = rows.map((p, i) => ({
    name: p.paymentMode,
    value: Number(p.amount) || 0,
    fill: colors[i % colors.length],
  }))
  const total = payments.reduce((sum, p) => sum + p.value, 0)
  return (
    <section className={panel}>
      <h2 className="font-bold">Today’s Payment Collection</h2>
      <div className="my-4 flex flex-wrap justify-between rounded-lg bg-blue-400/15 p-3 text-sm text-blue-100">
        Total Collection <b>{money(total)}</b>
      </div>
      {!payments.length && (
        <p className="text-center text-[#c5d6ef]">No payments</p>
      )}
      <div className="flex flex-wrap items-center justify-around gap-3">
        {total > 0 && (
          <PieChart width={142} height={142}>
            <Pie
              data={payments}
              isAnimationActive={false}
              dataKey="value"
              innerRadius={44}
              outerRadius={69}
            />
            <Tooltip formatter={money} />
          </PieChart>
        )}
        <div className="grow space-y-2">
          {payments.map((p, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <span
                className="size-2 rounded-full"
                style={{ background: p.fill }}
              />
              {p.name}
              <b className="ml-auto">{money(p.value)}</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Orders({ rows = [] }) {
  return (
    <section className={panel}>
      <h2 className="mb-4 font-bold">Today’s Recent Orders</h2>
      <div className="max-h-72 overflow-auto">
        <table className="w-full whitespace-nowrap text-left text-sm [&_td]:p-3 [&_th]:p-3">
          <thead className="sticky top-0 bg-[#2b4167] text-xs text-[#c5d6ef]">
            <tr>
              {[
                'Bill No.',
                'Qty',
                'Amount',
                'Payment Type',
                'Customer Name',
                'Bill Type',
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {rows.map((r, i) => (
              <tr key={r.id ?? i}>
                <td>{r.bill}</td>
                <td>{r.qty}</td>
                <td>{money(r.amount)}</td>
                <td>{r.payment}</td>
                <td>{r.name}</td>
                <td>{r.type}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="py-8 text-center text-[#c5d6ef]">
          No orders recorded today.
        </p>
      )}
    </section>
  )
}

export default function Reports({ pages, refresh }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    let live = true
    getMethod(api.zenxposGetDashboard)
      .then((r) => {
        if (!r.success || !r.data) throw Error()
        if (live) {
          setData(r.data)
          setError(false)
        }
      })
      .catch(() => {
        if (live) setError(true)
      })
    postMethod(api.zenxposGetDayCloseReport, {
      date: format(subDays(businessNow(), 1), 'dd-MM-yyyy'),
    })
      .then((r) => {
        if (live)
          setPending(
            r.success &&
              ['0', 'false'].includes(String(r.data?.dayClosed).toLowerCase())
          )
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [refresh])
  if (error)
    return (
      <p role="alert" className={panel}>
        Couldn’t load the dashboard. Use the refresh button to retry.
      </p>
    )
  if (!data)
    return (
      <div className={panel} role="status">
        Loading today’s figures…
      </div>
    )
  const percent = Number(data.salesPercentage || 0)
  const day = pages.find((p) => p.label === 'Day Close')
  return (
    <>
      {pending && day && (
        <Link
          className="block rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
          to={day.path}
        >
          Yesterday’s day close is pending. Review day close →
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {[
          ['Today’s Sales', money(data.totalSales), 'DashboardSaleIcon'],
          ['Today’s Expenses', null, 'OutIcon'],
          [
            'Net Profit',
            money(data.collectionSummary?.netProfit),
            'DashboardProfitIcon',
          ],
          ['Today’s Bills', data.totalBills ?? 0, 'DashboardBillIcon'],
        ].map(([label, value, icon]) => (
          <section key={label} className={panel + ' [overflow-wrap:anywhere]'}>
            <div className="mb-3 flex items-center justify-between gap-1 text-sm font-medium text-[#c5d6ef]">
              {label}
              <img
                className="size-6 object-contain brightness-0 invert opacity-90"
                alt=""
                src={iconUrl(icon)}
              />
            </div>
            {value === null ? (
              <div className="space-y-1 text-sm font-semibold">
                <p>
                  <span className="text-emerald-300">IN </span>
                  {money(data.income?.totalIncome)}
                </p>
                <p>
                  <span className="text-rose-300">OUT </span>
                  {money(data.expenses?.totalExpense)}
                </p>
              </div>
            ) : (
              <b className="text-lg tracking-tight sm:text-2xl">{value}</b>
            )}
            {icon === 'DashboardSaleIcon' && (
              <p
                className={
                  percent < 0
                    ? 'text-xs text-red-300'
                    : 'text-xs text-emerald-300'
                }
              >
                {percent > 0 ? '+' : ''}
                {percent}%
              </p>
            )}
          </section>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Comparison series={data.salesComparison} />
        <Shortcuts pages={pages} canSee />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(340px,2fr)]">
        <Orders rows={data.recentOrders} />
        <Collections rows={data.paymentSummary} />
      </div>
    </>
  )
}
