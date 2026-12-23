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
  return (
    <dialog
      className="m-auto max-w-md rounded-xl p-6 backdrop:bg-black/50"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
    >
      <fieldset className="space-y-4" disabled={busy}>
        <h2 className="text-lg font-bold">New login attempt blocked</h2>
        <p>
          {alert.deviceName || alert.platform || 'Unknown device'} ·{' '}
          {alert.location || 'Unknown location'}{' '}
          {alert.attemptedAt &&
            businessMoment(alert.attemptedAt)?.toLocaleString('en-IN')}
        </p>
        {!step ? (
          <>
            <p>Was this you?</p>
            <div className="flex gap-2">
              <button className="retail-primary" onClick={() => respond('me')}>
                Yes, it was me
              </button>
              <button
                className="retail-button"
                onClick={() => respond('not_me')}
              >
                No, it wasn't me
              </button>
            </div>
          </>
        ) : step === 'me' ? (
          <>
            <p>Log out here before signing in on the other device.</p>
            <button
              className="retail-primary"
              onClick={() => {
                close()
                open('Logout')
              }}
            >
              Log out here
            </button>
          </>
        ) : (
          <>
            <p>
              The attempt was reported. Change your password to protect your
              account.
            </p>
            <button
              className="retail-primary"
              onClick={() => {
                close()
                open('Change Password')
              }}
            >
              Change password
            </button>
          </>
        )}
        <button className="retail-button" onClick={dismiss}>
          Dismiss
        </button>
      </fieldset>
    </dialog>
  )
}
