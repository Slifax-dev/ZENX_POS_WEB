import { businessMoment } from '../../utils/serverClock'
import { useEffect, useRef, useState } from 'react'
import { CircleCheck, KeyRound, MonitorSmartphone, Phone } from 'lucide-react'
import api from '../../api/apiServices'
import { postMethod } from '../../api/axiosInstance'
import artwork from '../../assets/login.png'
import logo from '../../assets/zenxpos_logo.png'
import portrait from '../../assets/loginZenxpos.png'

export function AuthCard({ children }) {
  return <main className="auth-bg grid min-h-dvh place-items-center p-3">
    <section className="auth-card flex w-full max-w-[480px] overflow-hidden rounded-[20px] bg-white">
      <img alt="" src={artwork} className="auth-art hidden w-[38%] object-cover" />
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col justify-center px-5 py-6 sm:px-7">
          <img alt="ZenxPOS" src={portrait} className="mx-auto mb-7 max-w-[80%] landscape:hidden" />
          {children}
        </div>
      </div>
    </section>
  </main>
}

export function Heading({ children }) {
  return <>
    <h1 className="mb-5 text-center text-[30px] text-black">{children}</h1>
    <img src={logo} alt="ZenxPOS" className="compact-logo mx-auto mb-3 hidden w-36" />
  </>
}

export function Terms({ defaultChecked = true, className = 'my-4 justify-center text-black' }) {
  return <div className={'flex flex-wrap items-center gap-1 text-sm ' + className}>
    <label className="flex items-center gap-1"><input name="terms" type="checkbox" defaultChecked={defaultChecked} />I agree to the</label>
    <a className="text-primary underline" href="https://www.zenxpos.com/terms-conditions" target="_blank" rel="noreferrer">Terms &amp; Conditions</a>
  </div>
}

export function Dialog({ title, close, busy, children, className = '', icon }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => {
    e.preventDefault()
    if (!busy) close()
  }} className={'m-auto w-[min(92vw,420px)] rounded-2xl p-6 text-primary-dark backdrop:bg-black/50 ' + className}>
    {icon}
    <h2 className="mb-4 text-xl font-bold">{title}</h2>
    <div className="grid gap-4 wrap-anywhere">{children}</div>
  </dialog>
}

export function Feedback({ error }) {
  return error && <p role="alert" className="mt-1 text-sm text-red-600">{String(error)}</p>
}

export function Forgot({ initial, close }) {
  const [mobile, setMobile] = useState(/^\d{10}$/.test(initial) ? initial : '')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (!/^[6-9]\d{9}$/.test(mobile)) return setError('Enter a valid 10-digit mobile number.')
    setBusy(true)
    try {
      const result = await postMethod(api.zenxposForgot, { mobile })
      if (result.success === false) return setError(result.errors || result.message || 'Request failed')
      setMessage(result.message || 'Your password reset request was sent to your administrator.')
    } catch (err) {
      setError(err.response?.data?.errors || err.message)
    } finally { setBusy(false) }
  }
  return <Dialog title={message ? 'Request sent' : 'Forgot Password?'} close={close} busy={busy}
    className="login-dialog" icon={<div className="brand-icon mb-4" aria-hidden="true">
      {message ? <CircleCheck /> : <KeyRound />}
    </div>}>
    {message ? <p role="status">{message}</p> : <form onSubmit={submit}>
      <p className="mb-5">Enter your registered mobile number to request a password reset from your administrator.</p>
      <div className="form-group">
        <label htmlFor="reset-mobile">Registered mobile number</label>
        <div className="input-wrap">
          <Phone className="input-icon" size={16} aria-hidden="true" />
          <input id="reset-mobile" placeholder="Enter 10-digit mobile number" inputMode="numeric"
            autoComplete="tel-national" value={mobile} aria-invalid={!!error} disabled={busy}
            onChange={e => { setMobile(e.target.value.replace(/\D/g, '').slice(0,10)); setError('') }} />
        </div>
        <Feedback error={error} />
      </div>
      <button disabled={busy} className="sign-in">{busy ? 'Sending...' : 'Send Request'}</button>
    </form>}
    <button className={message ? 'sign-in' : 'text-sm text-blue-200 hover:text-white'} disabled={busy} onClick={close}>{message ? 'Back to login' : 'Cancel'}</button>
  </Dialog>
}

export function DeviceNotice({ notice, close, proceed }) {
  const [confirm, setConfirm] = useState(false)
  const device = notice.activeDevice || {}
  const limit = Number(notice.deviceLimit) || 1
  const loggedInAt = businessMoment(device.loggedInAt)
  const name = device.deviceName || (device.platform ? device.platform + ' device' : 'Another device')
  const canSignOut = notice.canSignOutOtherDevice === true
  const secondary = 'text-sm text-blue-200 hover:text-white'
  return <Dialog className='login-dialog device-dialog' icon={<div className='brand-icon mb-4' aria-hidden='true'><MonitorSmartphone size={22} /></div>}
    title={confirm ? 'Sign out on ' + name + '?' : 'Already logged in on another device'} close={close}>
    {confirm ? <>
      <p>{name}{limit === 1 && ' and any earlier signed-in devices'} will be logged out right away. Anything not yet saved on {name} may be lost.</p>
      <p className="rounded-lg border border-amber-300/30 bg-amber-400/10 p-3 device-warning">Only do this if {name} is yours and unavailable. If you don't recognise it, change your password after signing in.</p>
      <button className='sign-in' onClick={proceed}>Proceed anyway</button>
      <button className={secondary} onClick={() => setConfirm(false)}>Go back</button>
    </> : <>
      <p>{limit === 1 ? 'This account can be used on one device at a time and is currently active on:' : 'All ' + limit + ' devices are in use, including:'}</p>
      <div className="rounded-xl border border-white/15 bg-white/10 p-4"><strong>{name}</strong>
        <p>{device.location || 'Unknown location'}</p>
        {loggedInAt && <p>Logged in {loggedInAt.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>}
      </div>
      {canSignOut && <button className='sign-in' onClick={() => setConfirm(true)}>Sign out on {name}</button>}
      <button className={canSignOut ? secondary : 'sign-in'} onClick={close}>OK</button>
    </>}
  </Dialog>
}
