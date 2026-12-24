import { PasswordFields, Support } from './ProfileForms'
import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { getMethod, postMethod } from '../api/axiosInstance'
import { clearUser, updateUser } from '../redux/authSlice'
import {
  formatLicenseExpiryDate,
  getLicenseDaysRemaining,
} from './licenseExpiry'

function Brief({ result, pages, close }) {
  return (
    <div className="space-y-3">
      <b>{result.headline}</b>
      {result.cards?.map((c) => (
        <p key={c.label}>
          {c.label} · <b>{c.value}</b> {c.hint}
        </p>
      ))}
      {result.sections?.map((s, i) => (
        <section key={i} className="overflow-x-auto">
          <h3 className="font-semibold">{s.title}</h3>
          <table className="w-full text-left [&_td]:py-2">
            <thead>
              <tr>
                {s.columns?.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.rows?.map((r, j) => (
                <tr key={j}>
                  {s.columns?.map((c) => (
                    <td key={c.key}>{r[c.key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      {result.notes?.map((n) => (
        <p key={n}>{n}</p>
      ))}
      {result.actions?.map((a) => {
        const page = pages.find((p) => p.name === a.screen)
        return (
          page && (
            <Link
              className="block underline"
              key={a.label}
              state={a.params}
              to={page.path}
              onClick={close}
            >
              {a.label}
            </Link>
          )
        )
      })}
    </div>
  )
}

async function loadCheckout() {
  if (!window.Cashfree)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js'
      script.onload = resolve
      script.onerror = () => reject(Error('Could not load Cashfree.'))
      document.head.append(script)
    })
}

const sources = {
  'AI Brief': 'api/ai/credits',
  'Renew subscription': api.zenxposRenewalQuote,
}

export default function AccountDialog({
  title,
  onRenewed,
  close,
  plan,
  setPlan,
  user,
  pages,
}) {
  const dispatch = useDispatch()
  const [view, setView] = useState(title)
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [details, setDetails] = useState({})
  const [order, setOrder] = useState(null)
  const [result, setResult] = useState(null)
  const data = details[view]
  const expiry =
    user.licenseExpiryDate ||
    user.endDate ||
    user.expiryDate ||
    user.subscriptionEndDate
  const days = user.contract?.daysLeft ?? getLicenseDaysRemaining(expiry)
  useEffect(() => {
    if (!sources[view]) return
    let live = true
    getMethod(sources[view])
      .then((r) => {
        if (!r.data) throw Error()
        if (live) setDetails((prev) => ({ ...prev, [view]: r.data }))
      })
      .catch(() => {
        if (live) setError('Unable to load details. Please try again.')
      })
    return () => {
      live = false
    }
  }, [view])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    if (view === 'Help & Support' && !Object.hasOwn(values, 'title')) return
    setFeedback('')
    setBusy(true)
    setError('')
    async function send(url, body = {}) {
      const r = await postMethod(url, body)
      if (r.success === false) throw Error(r.message || 'Request failed.')
      return r
    }
    try {
      if (view === 'Logout') {
        try {
          await postMethod(api.zenxposLogout, {}, { timeout: 5000 })
        } catch {
          toast.warning(
            'Signed out locally. Server sign-out could not be confirmed.'
          )
        }
        dispatch(clearUser())
      } else if (view === 'Change Password') {
        if (values.newPassword !== values.confirmPassword)
          throw Error('Passwords do not match.')
        await send(api.zenxposChangePassword, values)
        toast.success('Password changed.')
        close()
      } else if (view === 'Help & Support') {
        if (
          values.title.trim().length < 3 ||
          values.description.trim().length < 5
        )
          throw Error('Please add a title and description.')
        const r = await send(api.zenxposCreateSupportIncident, {
          ...values,
          title: values.title.trim(),
          description: values.description.trim(),
          contactNumber: values.contactNumber.trim() || undefined,
        })
        setFeedback(r.message || 'Support request submitted.')
        form.reset()
      } else if (view === 'AI Brief') {
        const r = await send('api/ai/run/dailyBrief')
        if (!r.data?.result) throw Error('No brief available.')
        setResult(r.data.result)
      } else if (view === 'Purchase') {
        await send(api.zenxposPlanTrial)
        setPlan((await getMethod(api.zenxposCurrentPlan)).data)
        close()
      } else if (view === 'Renew subscription') {
        if (order) {
          const r = await send(api.zenxposVerifyCashfreeRenewal, {
            orderId: order.orderId,
          })
          if (!r.data?.paid)
            throw Error(
              'Payment has not been confirmed. Complete checkout and verify again.'
            )
          const fresh = await getMethod(api.zenxposGetPermissions)
          if (!fresh.data?.user)
            throw Error(
              'Payment verified. Sign in again to refresh your subscription.'
            )
          dispatch(
            updateUser({
              ...fresh.data.user,
              renewalRequired: !!fresh.data.user.renewalRequired,
              licenseExpiryDate:
                r.data.invoice?.renewedUntil ||
                fresh.data.user.contract?.endDate,
            })
          )
          onRenewed()
          toast.success('Payment verified.')
          close()
        } else {
          await loadCheckout()
          const checkout = (await send(api.zenxposCreateCashfreeRenewal)).data
          if (!checkout?.orderId || !checkout.paymentSessionId)
            throw Error('Checkout unavailable.')
          setOrder(checkout)
          const gateway = window.Cashfree({
            mode:
              checkout.environment === 'production' ? 'production' : 'sandbox',
          })
          const response = await gateway.checkout({
            paymentSessionId: checkout.paymentSessionId,
            redirectTarget: document.getElementById('renewal-checkout'),
          })
          if (response?.error) throw Error(response.error.message)
        }
      }
    } catch (e) {
      setError(
        String(
          e.response?.data?.errors ||
            e.response?.data?.message ||
            e.message ||
            'Please try again.'
        )
      )
    } finally {
      setBusy(false)
    }
  }
  const renew = (
    <button
      type="button"
      className="primary"
      onClick={() => {
        setError('')
        setView('Renew subscription')
      }}
    >
      Renew Now
    </button>
  )
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal()
      }}
      onCancel={(e) => (busy ? e.preventDefault() : close())}
      className={
        'm-auto max-h-[90dvh] rounded-2xl p-6 retail-dialog shadow-xl backdrop:bg-slate-950/45 ' +
        (view === 'Help & Support'
          ? 'w-[min(94vw,960px)]'
          : 'w-[min(92vw,480px)]')
      }
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{view}</h2>
          {view === 'Help & Support' && (
            <p className="text-sm opacity-75">We're here to help you</p>
          )}
        </div>
        <button aria-label="Close" disabled={busy} onClick={close}>
          <X size={20} />
        </button>
      </div>
      <div
        id="renewal-checkout"
        className={order ? 'h-96 overflow-auto' : ''}
      />
      <form onSubmit={submit}>
        <fieldset
          disabled={busy}
          className="min-w-0 space-y-4 text-sm [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-300 [&_input]:p-3"
        >
          {sources[view] && !data && !error && <p>Loading…</p>}
          {view === 'Logout' && (
            <>
              <p>Are you sure you want to logout?</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className="rounded-xl border border-[var(--border-color)]"
                  onClick={close}
                >
                  Cancel
                </button>
                <button className="rounded-xl bg-red-600 p-3 font-semibold text-white">
                  Logout
                </button>
              </div>
            </>
          )}
          {view === 'Change Password' && <PasswordFields />}
          {view === 'Help & Support' && <Support feedback={feedback} />}
          {view === 'License reminder' && (
            <>
              <p>
                {user.contract?.inGrace
                  ? 'Your license expired. Renew by ' +
                    formatLicenseExpiryDate(user.contract.graceEndsOn)
                  : days === 0
                  ? 'Your license expires today.'
                  : 'Your license expires in ' + days + ' day(s).'}
              </p>
              <p>Expiry date · {formatLicenseExpiryDate(expiry)}</p>
              {renew}
              <button type="button" className="w-full" onClick={close}>
                Continue
              </button>
            </>
          )}
          {view === 'Renew subscription' && data && (
            <>
              <p>
                {data.durationLabel} · ₹{Number(data.amount).toFixed(2)}
              </p>
              <p>
                Current expiry · {formatLicenseExpiryDate(data.currentExpiry)}
              </p>
              <button disabled={!data.cashfreeConfigured} className="primary">
                {order
                  ? 'Verify Payment'
                  : data.cashfreeConfigured
                  ? 'Pay with Cashfree'
                  : 'Cashfree unavailable'}
              </button>
            </>
          )}
          {view === 'Purchase' && (
            <>
              <p>
                Purchase requires Premium. Contact ZenxPOS to upgrade your plan.
              </p>
              {plan.canStartTrial && (
                <button className="primary">Start 1-day free trial</button>
              )}
            </>
          )}
          {view === 'AI Brief' &&
            data &&
            (result ? (
              <Brief result={result} pages={pages} close={close} />
            ) : (
              <>
                <p>
                  Review yesterday’s performance, today’s forecast and suggested
                  actions.
                </p>
                <p>
                  {data.left} of {data.daily} credits left today
                </p>
                <button className="primary" disabled={data.left < 1}>
                  Generate brief · 1 credit
                </button>
              </>
            ))}
          {busy && <p role="status">Please wait…</p>}
          {error && (
            <p role="alert" className="text-rose-300">
              {error}
            </p>
          )}
        </fieldset>
      </form>
    </dialog>
  )
}
