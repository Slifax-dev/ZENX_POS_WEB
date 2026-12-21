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
  Subscription: api.zenxposSubscriptionDetails,
  'AI Brief': 'api/ai/credits',
  'Renew subscription': api.zenxposRenewalQuote,
}

export default function AccountDialog({
  title,
  close,
  plan,
  setPlan,
  user,
  pages,
}) {
  const dispatch = useDispatch()
  const [view, setView] = useState(title)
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
    const values = Object.fromEntries(new FormData(event.currentTarget))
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
          contactNumber: values.contactNumber.trim() || undefined,
        })
        toast.success(r.message || 'Support request submitted.')
        close()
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
      setError(e.response?.data?.message || e.message || 'Please try again.')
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
      className="m-auto max-h-[90dvh] w-[min(92vw,480px)] rounded-2xl p-6 retail-dialog shadow-xl backdrop:bg-slate-950/45"
    >
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-xl font-bold">{view}</h2>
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
              <p>Sign out of ZenxPOS on this device?</p>
              <button className="primary">Logout</button>
            </>
          )}
          {view === 'Change Password' && (
            <>
              {['oldPassword', 'newPassword', 'confirmPassword'].map(
                (name, i) => (
                  <label key={name} className="block">
                    {['Old password', 'New password', 'Confirm password'][i]}
                    <input
                      required
                      type="password"
                      name={name}
                      autoComplete={i ? 'new-password' : 'current-password'}
                    />
                  </label>
                )
              )}
              <button className="primary">Change Password</button>
            </>
          )}
          {view === 'Help & Support' && (
            <>
              <a className="underline" href="mailto:support@zenxpos.com">
                support@zenxpos.com
              </a>
              <input
                name="title"
                required
                minLength={3}
                placeholder="Request title"
                aria-label="Request title"
              />
              <select name="priority" defaultValue="P3" aria-label="Priority">
                <option>P1</option>
                <option>P2</option>
                <option>P3</option>
              </select>
              <input type="hidden" name="category" value="other" />
              <textarea
                required
                minLength={5}
                className="w-full rounded-lg border border-slate-300 p-3"
                name="description"
                placeholder="Describe the issue"
                aria-label="Description"
              />
              <input
                name="contactNumber"
                type="tel"
                placeholder="Contact number (optional)"
                aria-label="Contact number"
              />
              <button className="primary">Submit request</button>
            </>
          )}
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
          {view === 'Subscription' && data && (
            <>
              <b>{data.subscriptionPlan?.name || data.plan?.label}</b>
              <p>
                {data.startDate} – {data.endDate} · {data.status}
              </p>
              <p>Subscription paid · ₹{data.subscriptionPaid}</p>
              {renew}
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
          {view === 'About ZenxPOS' && <p>ZenxPOS Web · {user.businessName}</p>}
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
