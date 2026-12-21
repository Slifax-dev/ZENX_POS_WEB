import { useState } from 'react'
import { useStore } from 'react-redux'
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import api from '../../api/apiServices'
import { postMethod } from '../../api/axiosInstance'
import { finishLogin } from '../../redux/store'
import { Terms, Feedback, Forgot, DeviceNotice } from './AuthControls'
import loginArtwork from '../../assets/loginPage.png'
import logo from '../../assets/zenxpos_logo.png'
import Register from './Register'

const inputBox = 'flex h-[50px] items-center gap-3 rounded-xl border border-[#cedde9] bg-white px-4 text-[#497398] shadow-xs focus-within:text-sky-700 transition focus-within:border-sky-500 focus-within:ring-3 focus-within:ring-sky-100'
const inputText = 'min-w-0 flex-1 h-full text-base text-slate-900 outline-none placeholder:text-slate-500'
const linkStyle = 'font-semibold text-[#036ba8] underline-offset-4 hover:underline'

function deviceDetails() {
  let deviceId = localStorage.getItem('zenxpos.device')
  if (!deviceId) {
    deviceId = crypto.randomUUID()
    localStorage.setItem('zenxpos.device', deviceId)
  }
  return { deviceId, deviceName: 'ZenxPOS Web', platform: 'web' }
}

export default function Login() {
  const store = useStore()
  const [emailOrMobile, setEmailOrMobile] = useState('')
  const [emailOrMobileError, setEmailOrMobileError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [forgot, setForgot] = useState(false)
  const [register, setRegister] = useState(false)

  const validateEmailOrMobile = value => {
    if (!value || value.trim() === '') {
      return 'Mobile number or email is required';
    }

    const isMobile = /^\d+$/.test(value);

    if (isMobile) {
      if (value.length !== 10) {
        return 'Mobile number must be exactly 10 digits';
      }
      if (!/^[6-9]/.test(value)) {
        return 'Please enter a valid mobile number starting with 6, 7, 8, or 9';
      }
    } else {
      const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
      if (!emailRegex.test(value)) {
        return 'Please enter a valid email address';
      }
    }

    return '';
  };

  const validatePassword = pass => {
    if (!pass || pass.trim() === '') {
      return 'Password is required';
    }
    return '';
  };

  const showLoginErrorInline = error => {
    const message = Array.isArray(error)
      ? error.join(' ')
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object'
          ? Object.values(error).flat().join(' ')
          : '';
    const displayMessage = message || 'Invalid email/mobile number or password';
    const normalizedMessage = displayMessage.toLowerCase();
    const errorFields =
      error && typeof error === 'object' && !Array.isArray(error)
        ? Object.keys(error).join(' ').toLowerCase()
        : '';

    setEmailOrMobileError('');
    setPasswordError('');

    if (
      /(email|mobile|phone|username).*(not found|does not exist|invalid|incorrect|registered)/i.test(normalizedMessage) ||
      /(email|mobile|phone|username)/i.test(errorFields)
    ) {
      setEmailOrMobileError(displayMessage);
    } else {
      // Most login APIs return a combined "invalid credentials" message.
      // Show that beneath Password, where users can correct either credential.
      setPasswordError(displayMessage);
    }
  };

  const handleEmailOrMobileChange = text => {
    if (/^\d/.test(text)) {
      const cleanedText = text.replace(/[^0-9]/g, '');
      if (cleanedText.length <= 10) {
        setEmailOrMobile(cleanedText);
      }
    } else {
      setEmailOrMobile(text);
    }

    if (emailOrMobileError) {
      setEmailOrMobileError('');
    }
  };

  async function login(params) {
    setBusy(true)
    setNotice(null)
    try {
      const result = await postMethod(api.zenxposLogin, params)
      const user = result?.data?.user
      if (result?.data?.code === 'SESSION_ACTIVE_ELSEWHERE') return setNotice({ ...result.data, params })
      if (!result?.success || !user?.token?.trim()) return showLoginErrorInline(result?.errors || result?.message)
      await finishLogin(user)
      const auth = store.getState().auth
      if (auth.token !== user.token) return
      if (auth.renewalRequired) toast.info('Subscription renewal required')
      else toast.success(result.message || 'Success')
    } catch (err) {
      const { data, status } = err.response || {}
      if (data?.data?.code === 'SESSION_ACTIVE_ELSEWHERE') return setNotice({ ...data.data, params })
      const error = data?.errors || data?.message || 'Something went wrong'
      if ([401,403].includes(status) || typeof error === 'object' || /invalid|incorrect|credential|password|email|mobile/i.test(error)) {
        showLoginErrorInline(error)
      } else if (err.response || !err.request) toast.error('Login Failed', { description: String(error) })
    } finally { setBusy(false) }
  }

  function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const password = form.get('password')
    const idError = validateEmailOrMobile(emailOrMobile)
    const passError = validatePassword(password)
    setEmailOrMobileError(idError)
    setPasswordError(passError)
    if (idError || passError) return
    if (!form.has('terms')) return toast.error('Please accept Terms & Conditions')
    try {
      void login({ mobileEmail: emailOrMobile, password, ...deviceDetails() })
    } catch { toast.error('Use HTTPS or localhost and allow browser storage to sign in.') }
  }

  return <>
    <div hidden={register}>
      <main className="grid min-h-dvh place-items-center bg-white text-[#193754] sm:bg-[radial-gradient(ellipse_at_75%_45%,#fff_5%,#edf6fc_53%,#d9effa)] lg:landscape:grid-cols-[51%_49%]">
        <div className="relative hidden size-full drop-shadow-[12px_0_32px_rgba(18,103,158,0.12)] lg:landscape:block">
          <img src={loginArtwork} alt="" className="absolute inset-0 size-full saturate-85 [clip-path:ellipse(62%_78%_at_35%_58%)]" />
        </div>
        <section className="my-4 w-full min-w-0 max-w-[504px] overflow-hidden bg-white sm:w-[90%] sm:rounded-[26px] sm:shadow-[0_24px_64px_-24px_#10467840,0_2px_8px_#10467808] sm:ring-1 sm:ring-white">
          <header className="relative isolate overflow-hidden bg-linear-to-bl from-sky-100 via-white to-white px-5 pt-7 pb-6 sm:px-10 sm:pt-9">
            <svg aria-hidden="true" viewBox="0 0 156 180" className="absolute -top-4 -right-3 -z-10 w-32 text-sky-400/15 mask-b-from-55% mask-b-to-100% sm:w-44">
              <path fill="currentColor" d="M13 180 124 0h26L22 180ZM8 0h33l24 61-15 24Zm74 109 16-23 39 94h-30Z" />
              <path stroke="currentColor" strokeWidth="2" d="M0 180 110 0M45 180 156 20" />
            </svg>
            <img src={logo} alt="ZenXPOS" className="mb-6 w-36 sm:w-40" />
            <h1 className="text-3xl font-bold tracking-tight text-[#092e52] sm:text-4xl">Welcome back<span className="text-sky-500">.</span></h1>
            <p className="mt-1.5 text-slate-600">Sign in to manage your business</p>
          </header>
          <form onSubmit={submit} className="space-y-5 px-5 text-sm sm:px-10">
            <div>
              <label htmlFor="login-username" className="mb-2 block font-semibold">Email or mobile number</label>
              <div className={inputBox}>
                <UserRound size={19} />
                <input id="login-username" className={inputText} autoComplete="username" placeholder="Email or mobile number"
                  maxLength={/^\d/.test(emailOrMobile) ? 10 : 50} value={emailOrMobile} onChange={e => handleEmailOrMobileChange(e.target.value)} />
              </div>
              <Feedback error={emailOrMobileError} />
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="login-password" className="font-semibold">Password</label>
                <button type="button" className={linkStyle} onClick={() => setForgot(true)}>Forgot password?</button>
              </div>
              <div className={inputBox}>
                <LockKeyhole size={19} />
                <input id="login-password" className={inputText} placeholder="Enter your password" name="password" autoComplete="current-password"
                  type={visible ? 'text' : 'password'} onChange={() => setPasswordError('')} />
                <button type="button" className="-mr-3 grid size-11 place-items-center rounded-lg hover:text-primary" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
                  {visible ? <Eye size={19} /> : <EyeOff size={19} />}
                </button>
              </div>
              <Feedback error={passwordError} />
            </div>
            <label className="flex items-center gap-2 landscape:hidden"><input type="checkbox" className="size-4 accent-primary" />Remember me</label>
            <Terms defaultChecked={false} className="justify-start text-slate-700 [&_input]:size-4 [&_input]:accent-primary [&_label]:gap-2 [&_a]:font-semibold [&_a]:text-[#036ba8]" />
            <button disabled={busy} className="group flex h-[52px] w-full items-center justify-center gap-3 rounded-xl bg-linear-to-r from-[#072e56] to-[#00588c] text-base font-semibold text-white shadow-lg shadow-sky-900/15 transition hover:brightness-110 active:scale-[.99] disabled:cursor-wait disabled:opacity-60">
              {busy ? 'Signing in?' : 'Sign in'}
              {!busy && <ArrowRight size={19} className="motion-safe:transition-transform group-hover:translate-x-1" />}
            </button>
            <p className="-mx-5 mt-7 border-t border-sky-100 bg-sky-50/60 px-4 py-5 text-center text-slate-600 sm:-mx-10">New to ZenXPOS? <button type="button" disabled={busy} className={linkStyle} onClick={() => setRegister(true)}>Register your business</button></p>
          </form>
        </section>
      </main>
    </div>
    {register && <Register close={() => setRegister(false)} />}
    {forgot && <Forgot initial={emailOrMobile} close={() => setForgot(false)} />}
    {notice && <DeviceNotice notice={notice} close={() => setNotice(null)}
      proceed={() => login({ ...notice.params, signOutOtherDevice: true })} />}
  </>
}
