import { Clock, Info, LockKeyhole, MapPin, ShieldAlert, Smartphone, X } from 'lucide-react'
import { useEffect, useState, useRef } from 'react'
import { getMethod, postMethod } from '../api/axiosInstance'
import api from '../api/apiServices'
import { businessMoment } from '../utils/serverClock'
import { result, useAction } from './operations'

export default function LoginAlerts({ open }) {
  const [alert, setAlert] = useState(null)
  const [step, setStep] = useState('')
  const dialog = useRef(null)
  const { busy, run } = useAction()
  useEffect(() => {
    if (alert) {
      if (!dialog.current.open) dialog.current.showModal()
      return
    }
    let alive = true,
      polling = false
    async function check() {
      if (document.hidden || polling || !alive) return
      polling = true
      try {
        const data = await result(getMethod(api.zenxposGetLoginAlerts))
        const next = data?.alerts?.[0]
        if (alive && next?.id && !document.hidden) setAlert(next)
      } catch {
        /* Retry on the next active interval. */
      } finally {
        polling = false
      }
    }
    check()
    const timer = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [alert])
  if (!alert) return null
  function close() {
    setStep('')
    setAlert(null)
  }
  function respond(response) {
    run(async () => {
      await result(
        postMethod(api.zenxposRespondLoginAlert, {
          alertId: alert.id,
          response,
        })
      )
      if (response === 'dismissed') close()
      else setStep(response)
    })
  }
  const dismiss = () => {
    if (!busy) {
      if (step) close()
      else respond('dismissed')
    }
  }
  const device = alert.deviceName || (alert.platform ? alert.platform + ' device' : 'Unknown device')
  const location = alert.location || 'Unknown location'
  const time = alert.attemptedAt && businessMoment(alert.attemptedAt)?.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
  const mine = step === 'me'
  const Icon = !step ? ShieldAlert : mine ? Info : LockKeyhole
  const badge = !step
    ? 'bg-(--module-warning-bg) text-(--module-warning)'
    : mine
    ? 'bg-(--module-selected) text-(--module-link)'
    : 'bg-(--module-error-bg) text-(--module-danger)'
  const primary = 'mb-2 w-full rounded-lg [background:var(--action)] py-2.5 text-sm font-semibold text-white hover:brightness-110'
  const secondary = 'w-full rounded-lg border border-(--border-color) py-2.5 text-[13px] font-semibold text-(--module-link) hover:bg-(--input-bg)'
  return (
    <dialog
      className="m-auto max-h-[92dvh] w-80 max-w-[calc(100vw-24px)] overflow-y-auto rounded-[14px] bg-(--dropdown-bg) p-4 text-center text-(--text-color) shadow-xl backdrop:bg-black/45"
      ref={dialog}
      aria-labelledby="login-alert-title"
      aria-describedby="login-alert-message"
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
    >
      <fieldset className="min-w-0 wrap-anywhere disabled:opacity-70" disabled={busy}>
        <button
          className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-(--input-bg) text-(--muted-color) hover:text-(--text-color)"
          onClick={dismiss}
          aria-label="Close"
        >
          <X size={18} />
        </button>
        <div className={'mx-auto mb-2 grid size-[54px] place-items-center rounded-full ' + badge}>
          <Icon size={22} aria-hidden="true" />
        </div>
        <h2 id="login-alert-title" className="mb-1.5 text-[15px] font-bold">
          {!step ? 'New login attempt' : mine ? 'You are logged in on this device' : 'Secure your account'}
        </h2>
        <p id="login-alert-message" className="mb-2.5 text-xs leading-[17px] text-(--muted-color) [&_strong]:font-semibold [&_strong]:text-(--text-color)">
          {!step ? (
            'Someone tried to log in to your account from another device. The login was blocked because this device is already signed in.'
          ) : mine ? (
            <>Your account can be used on a limited number of devices at a time, and it is currently active here. To use <strong>{device}</strong>, log out on this device first, then sign in there.</>
          ) : (
            <>The attempt from <strong>{device}</strong> ({location}) was blocked and reported. Someone may know your password. Please change it now.</>
          )}
        </p>
        {!step ? (
          <>
            <div className="mb-2.5 grid gap-1.5 rounded-[10px] bg-(--input-bg) p-2.5 text-left text-[13px] font-medium [&>div]:flex [&>div]:items-center [&>div]:gap-2 [&_svg]:shrink-0 [&_svg]:text-(--module-link)">
              <div><Smartphone size={15} aria-hidden="true" />{device}</div>
              <div><MapPin size={15} aria-hidden="true" />{location}</div>
              {time && <div><Clock size={15} aria-hidden="true" />{time}</div>}
            </div>
            <p className="mb-2 text-sm font-semibold">Was this you?</p>
            <button className={primary} onClick={() => respond('me')}>Yes, it was me</button>
            <button
              className="w-full rounded-lg border border-(--red) py-2.5 text-[13px] font-semibold text-(--module-danger) hover:bg-(--module-error-bg)"
              onClick={() => respond('not_me')}
            >
              No, secure my account
            </button>
          </>
        ) : (
          <>
            <button
              className={primary}
              onClick={() => {
                close()
                open(mine ? 'Logout' : 'Change Password')
              }}
            >
              {mine ? 'Log out this device' : 'Change password'}
            </button>
            <button className={secondary} onClick={close}>
              {mine ? 'Stay signed in here' : 'Later'}
            </button>
          </>
        )}
      </fieldset>
    </dialog>
  )
}
