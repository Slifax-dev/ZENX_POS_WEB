import { lazy, Suspense, useEffect, useState } from 'react'
import Shortcuts from './Shortcuts'
import { CalendarDays, RefreshCw, Sparkles } from 'lucide-react'
import { postMethod } from '../api/axiosInstance'
import api from '../api/apiServices'
import { format, subDays } from 'date-fns'
import { isDayClosed, dashboardDate } from '../utils/businessDate'
import { businessNow } from '../utils/serverClock'
import { getLicenseDaysRemaining } from './licenseExpiry'
const Reports = lazy(() => import('./Reports'))
export default function Dashboard({ user, pages, canSee, open }) {
  const [refresh, setRefresh] = useState(0)
  const [closed, setClosed] = useState(null)
  const today = businessNow()
  const yesterday = subDays(today, 1)
  const date = format(yesterday, 'dd-MM-yyyy')
  useEffect(() => {
    let live = true
    postMethod(api.zenxposGetDayCloseReport, { date })
      .then((r) => {
        if (live)
          setClosed(Boolean(r.success && isDayClosed(r.data?.dayClosed)))
      })
      .catch(() => {
        if (live) setClosed(false)
      })
    return () => {
      live = false
    }
  }, [date, refresh])
  const days =
    user.contract?.daysLeft ??
    getLicenseDaysRemaining(
      user.licenseExpiryDate ||
        user.endDate ||
        user.expiryDate ||
        user.subscriptionEndDate
    )
  const warn =
    canSee &&
    (user.contract?.inGrace || (days != null && days >= 0 && days <= 7))
  useEffect(() => {
    const update = () => setRefresh((n) => n + 1)
    window.addEventListener('focus', update)
    return () => window.removeEventListener('focus', update)
  }, [])
  useEffect(() => {
    if (!warn) return
    const timer = setTimeout(() => open('License reminder'), 2000)
    return () => clearTimeout(timer)
  }, [warn, open])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <h2 className="mr-auto text-xl font-bold tracking-tight sm:text-[22px]">
          Welcome,{' '}
          <span className="text-[color:var(--blue)]">
            {user.name || user.userName}
          </span>
        </h2>
        {canSee && user.aiEnabled !== false && (
          <button
            className="flex items-center gap-2 retail-active rounded-xl px-4 py-2.5 text-sm font-semibold"
            onClick={() => open('AI Brief')}
          >
            <Sparkles size={16} />
            AI Brief
          </button>
        )}
        <span className="flex items-center gap-2 text-xs sm:text-sm text-[color:var(--muted-color)]">
          <CalendarDays size={16} />
          Business Date ·{' '}
          {closed === null
            ? '...'
            : format(dashboardDate(today, closed), 'dd-MMM-yyyy')}
        </span>
        {canSee && (
          <button
            className="rounded-xl border border-[var(--border-color)] bg-[var(--input-bg)] p-2.5 hover:bg-[var(--table-hover)]"
            aria-label="Refresh dashboard"
            onClick={() => setRefresh((n) => n + 1)}
          >
            <RefreshCw size={17} />
          </button>
        )}
      </div>
      {canSee ? (
        <Suspense fallback={<p>Loading dashboard...</p>}>
          <Reports
            pending={closed === false ? date : null}
            pages={pages}
            refresh={refresh}
          />
        </Suspense>
      ) : (
        <>
          <Shortcuts pages={pages} canSee={false} />
          <p>
            Shortcuts depend on your permissions. Ask your admin if you need
            more access.
          </p>
          <button
            className="font-semibold underline"
            onClick={() => open('Help & Support')}
          >
            Need help?
          </button>
        </>
      )}
    </div>
  )
}
