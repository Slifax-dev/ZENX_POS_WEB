import { useEffect, useState } from 'react'
import { Download, Mail, RefreshCw, Check } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import client, { getMethod, postMethod } from '../api/axiosInstance'

const STATUS = {
  active: {
    label: 'Active',
    color: '#067647',
    background: '#ECFDF3',
    icon: 'check-decagram',
  },
  expiring: {
    label: 'Expiring soon',
    color: '#B54708',
    background: '#FFFAEB',
    icon: 'clock-alert-outline',
  },
  grace: {
    label: 'Expired · grace period',
    color: '#B42318',
    background: '#FEF3F2',
    icon: 'alert-circle-outline',
  },
  expired: {
    label: 'Expired',
    color: '#B42318',
    background: '#FEF3F2',
    icon: 'close-octagon-outline',
  },
}
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'subscription', label: 'Subscription' },
  { key: 'installation', label: 'Installation' },
]
const money = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
const actionLabel = (plan, current) => {
  if (!current) return `Choose ${plan.name}`
  const more =
    (plan.modules?.length || 0) > (current.modules?.length || 0) ||
    (plan.offerPrice !== null &&
      current.offerPrice !== null &&
      plan.offerPrice > current.offerPrice)
  return `${more ? 'Upgrade to' : 'Switch to'} ${plan.name}`
}
const panel = 'retail-panel min-w-0 space-y-3 p-5'
const subtle = 'text-sm opacity-75'
const button =
  'rounded-xl border border-[var(--border-color)] bg-[var(--input-bg)] px-4 py-2 text-sm font-medium hover:bg-[var(--card-hover)] disabled:opacity-50'
const noteFor = (paid) =>
  `A new plan starts the day ${paid ? 'it is paid' : 'ZenxPOS confirms it'} and runs for 12 months. Days left on your current plan are not carried forward.`

function Plans({ data, change, choose, payNow }) {
  const {
    planRequest: request,
    subscriptionPlan: current,
    plans = [],
    canRequestPlan,
    planDisplay = 'show',
  } = data
  const prices = planDisplay === 'show'
  return (
    <>
      {request && (
        <section className={panel}>
          <h2 className="font-bold">
            {request.currentPlanName && request.currentPlanName + ' → '}
            {request.planName} requested{' '}
            {request.requestedOn && 'on ' + request.requestedOn}
          </h2>
          <p>
            ZenxPOS will contact you to confirm the plan and payment. It starts
            on the day it is confirmed and runs for 12 months.
          </p>
          {canRequestPlan && (
            <button className={button} onClick={() => change(null)}>
              Cancel request
            </button>
          )}
        </section>
      )}
      {plans?.length > 0 && planDisplay !== 'hidden' && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">
            {current ? 'Plans' : 'Choose a plan'}
          </h2>
          <p className={subtle}>
            {payNow && canRequestPlan
              ? 'Pay for a new plan here and it starts today, for 12 months.'
              : canRequestPlan
              ? 'Choose a plan and ZenxPOS will confirm it with you.'
              : 'Ask your store’s primary admin to change the plan.'}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => (
              <article key={plan.id} className={panel + ' flex flex-col'}>
                <h3 className="flex flex-wrap justify-between gap-1 text-lg font-bold">
                  {plan.name}
                  {plan.id === current?.id && (
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs">
                      ✓ Your plan
                    </span>
                  )}
                </h3>
                {plan.tagline && <p>{plan.tagline}</p>}
                {prices && plan.offerPrice != null ? (
                  <p>
                    <b className="text-xl">{money(plan.offerPrice)}</b> / month{' '}
                    {plan.discountPercent > 0 && (
                      <>
                        <del>{money(plan.mrp)}</del> Save {plan.discountPercent}
                        %
                      </>
                    )}
                  </p>
                ) : (
                  <p>Contact us for pricing</p>
                )}
                <p className={subtle}>{plan.moduleLabels?.join(' · ')}</p>
                <ul className="grow space-y-2">
                  {plan.features?.map((feature) => (
                    <li className="flex gap-2" key={feature}>
                      <Check className="shrink-0" size={17} />
                      {feature}
                    </li>
                  ))}
                </ul>
                {plan.id !== current?.id &&
                  (request?.status === 'pending' &&
                  request.planId === plan.id ? (
                    <b>Requested · ZenxPOS will confirm</b>
                  ) : (
                    canRequestPlan && (
                      <button className="primary" onClick={() => choose(plan)}>
                        {actionLabel(plan, current)}
                      </button>
                    )
                  ))}
              </article>
            ))}
          </div>
          {prices &&
            [...new Set(plans.map((p) => p.priceNote).filter(Boolean))].map(
              (text) => (
                <p key={text} className={subtle}>
                  {text}
                </p>
              )
            )}
          {current && canRequestPlan && <p className={subtle}>{noteFor(prices)}</p>}
        </section>
      )}
    </>
  )
}

export default function Subscription({ renew }) {
  const [data, setData] = useState(null)
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision((n) => n + 1)
  useEffect(() => {
    let live = true
    getMethod(api.zenxposSubscriptionDetails)
      .then((r) => {
        if (!r.data || r.success === false) throw Error()
        if (live) {
          setData(r.data)
          setError('')
        }
      })
      .catch(() => {
        if (live) setError('Could not load subscription details.')
      })
    return () => {
      live = false
    }
  }, [revision])
  async function run(task) {
    if (busy) return
    setBusy(true)
    try {
      await task()
    } catch (e) {
      toast.error(e.response?.data?.message || e.message || 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  async function send(url, body = {}) {
    const r = await postMethod(url, body)
    if (r.success === false) throw Error(r.message || 'Request failed.')
    return r
  }
  function change(plan) {
    const message = plan
      ? actionLabel(plan, data.subscriptionPlan) +
        '? ZenxPOS will contact you to confirm payment. ' +
        noteFor(false)
      : 'Cancel your request for ' + data.planRequest.planName + '?'
    if (!window.confirm(message)) return
    run(async () => {
      const r = plan
        ? await send(api.zenxposPlanRequest, { planId: plan.id })
        : await send(api.zenxposPlanRequestCancel)
      toast.success(
        r.message || (plan ? 'Plan requested.' : 'Plan request cancelled.')
      )
      refresh()
    })
  }
  // With prices shown, a store on a plan pays for another plan here and it starts today; with
  // prices hidden (or no plan yet) the choice goes to ZenxPOS as a request.
  const current = data?.subscriptionPlan ?? null
  const payNow = Boolean(current) && data?.planDisplay === 'show'
  const buy = (plan) => renew({ ...plan, label: actionLabel(plan, current) })
  const choose = (plan) => (payNow ? buy(plan) : change(plan))
  const nextPlan =
    payNow && data.canRequestPlan
      ? (data.plans || [])
          .filter(
            (plan) =>
              plan.id !== current.id &&
              Number(plan.offerPrice) > Number(current.offerPrice)
          )
          .sort((a, b) => a.offerPrice - b.offerPrice)[0]
      : null
  function download(invoice) {
    run(async () => {
      const { data: blob } = await client.get(
        api.zenxposInvoicePdf(invoice.id),
        { responseType: 'blob', headers: { Accept: 'application/pdf' } }
      )
      if ((await blob.slice(0, 5).text()) !== '%PDF-')
        throw Error('Invoice PDF unavailable.')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'ZenxPOS-Invoice-' + invoice.invoiceNumber + '.pdf'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    })
  }
  function email(invoice) {
    run(async () => {
      const r = await send(api.zenxposEmailInvoice(invoice.id))
      toast.success(
        invoice.invoiceNumber +
          ' was emailed to ' +
          (r.data?.sentTo || data.email.to || 'your email')
      )
    })
  }
  if (error)
    return (
      <div role="alert">
        {error}{' '}
        <button className={button} onClick={refresh}>
          Retry
        </button>
      </div>
    )
  if (!data) return <p role="status">Loading subscription…</p>
  const { plan, installation, addOns, email: recipient } = data
  const invoices = (data.invoices || []).filter(
    (row) => filter === 'all' || row.type === filter
  )
  return (
    <fieldset disabled={busy} className="min-w-0 space-y-5 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Subscription</h1>
          <p className={subtle}>Your ZenxPOS plan, validity and invoices</p>
        </div>
        <button
          aria-label="Refresh subscription"
          className={button}
          onClick={refresh}
        >
          <RefreshCw size={18} />
        </button>
        {nextPlan && (
          <button className={button} onClick={() => buy(nextPlan)}>
            Upgrade to {nextPlan.name}
          </button>
        )}
        <div>
          <button className="primary" onClick={() => renew(null)}>
            Renew plan
          </button>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <section className={panel}>
          <h2 className="font-semibold">Current plan</h2>
          <b className="block text-2xl">
            {data.subscriptionPlan?.name || plan?.label}
          </b>
          {data.subscriptionPlan && <p>{plan?.label} billing</p>}
          {current && data.planDisplay !== 'show' ? (
            <p>Contact ZenxPOS for plan pricing</p>
          ) : data.planPrice ? (
            <>
              <p>
                <b className="text-xl">{money(data.planPrice.monthly)}</b> / month
              </p>
              <p>
                {money(data.planPrice.total)} for {data.planPrice.months} months
                · incl. {data.planPrice.gstPercent}% GST
              </p>
            </>
          ) : (
            plan && (
              <p>
                {money(plan.amount)}{' '}
                {plan.months && ' / ' + plan.months + ' months'} · incl.{' '}
                {plan.gstPercent}% GST
              </p>
            )
          )}
          <span
            className="inline-block rounded-full px-3 py-1 text-xs font-bold"
            style={{
              background: STATUS[data.status]?.background,
              color: STATUS[data.status]?.color,
            }}
          >
            {STATUS[data.status]?.label || data.status}
          </span>
        </section>
        <section className={panel}>
          <h2 className="font-semibold">Validity</h2>
          <div className="flex justify-between gap-2">
            <p>
              Started<b className="block">{data.startDate || '—'}</b>
            </p>
            <p>
              Valid till<b className="block">{data.endDate || '—'}</b>
            </p>
          </div>
          {plan?.months > 0 && data.daysLeft != null && (
            <progress
              className="w-full accent-blue-500"
              max={plan.months * 30.4}
              value={Math.max(0, data.daysLeft)}
            />
          )}
          <p>
            {data.status === 'grace'
              ? 'Renew by ' +
                data.graceEndsOn +
                ' · ' +
                data.graceDaysLeft +
                ' days left'
              : data.status === 'expired'
              ? 'Your plan has ended. Renew to continue billing.'
              : data.daysLeft === 0
              ? 'Your plan ends today.'
              : data.daysLeft + ' days left'}
          </p>
        </section>
        <section className={panel}>
          <h2 className="font-semibold">Payments</h2>
          {[
            ['Subscription paid', data.subscriptionPaid],
            ['Installation', installation?.amount],
            ['Installation paid', installation?.paid],
            ['Installation balance', installation?.balance],
          ].map(([label, value]) => (
            <p className="flex justify-between gap-2" key={label}>
              {label}
              <b>{money(value)}</b>
            </p>
          ))}
        </section>
      </div>
      <Plans data={data} change={change} choose={choose} payNow={payNow} />
      {(addOns?.whatsapp || addOns?.ai) && (
        <section className={panel}>
          <h2 className="font-bold">Charged separately</h2>
          {addOns.whatsapp && (
            <p>
              <b>WhatsApp messages</b> ·{' '}
              {addOns.whatsapp.enabled
                ? (addOns.whatsapp.freePerMonth
                    ? addOns.whatsapp.freePerMonth + ' free a month, then '
                    : '') +
                  money(addOns.whatsapp.pricePerMessage) +
                  ' per message'
                : 'Not enabled'}
            </p>
          )}
          {addOns.ai && (
            <p>
              <b>ZenxPOS AI</b> · {addOns.ai.creditsPerDay} credits a day,
              refreshed every morning
            </p>
          )}
        </section>
      )}
      <section className={panel}>
        <h2 className="text-lg font-bold">Invoices</h2>
        <p className={subtle}>
          {recipient?.available
            ? 'Email sends to ' + recipient.to
            : 'Email is not set up yet, use Download'}
        </p>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              aria-pressed={filter === f.key}
              className={button + (filter === f.key ? ' retail-active' : '')}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        {!invoices.length && (
          <p>No invoices yet. They appear here after each payment.</p>
        )}
        {invoices.map((i) => (
          <div
            key={i.id}
            className="flex flex-wrap items-center gap-3 border-t border-[var(--border-color)] pt-3"
          >
            <div className="mr-auto">
              <b>{i.invoiceNumber}</b>
              <p className={subtle}>
                {i.title} · {i.date || '—'} · {i.paymentMode}
              </p>
            </div>
            <b>{money(i.amount)}</b>
            <button className={button} onClick={() => download(i)}>
              <Download size={15} className="mr-2 inline" />
              Download
            </button>
            <button
              className={button + ' retail-active'}
              disabled={!recipient?.available}
              onClick={() => email(i)}
            >
              <Mail size={15} className="mr-2 inline" />
              Email me
            </button>
          </div>
        ))}
      </section>
    </fieldset>
  )
}
