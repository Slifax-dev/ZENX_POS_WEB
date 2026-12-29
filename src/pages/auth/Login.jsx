import { useState } from 'react'
import { isRestaurantAccount, RESTAURANT_ACCOUNT_MESSAGE } from '../../utils/restaurantAccount'
import { useStore } from 'react-redux'
import { LogIn, UserPlus, LockKeyhole, UserRound, Sun, Moon } from 'lucide-react'
import { toast } from 'sonner'
import api from '../../api/apiServices'
import { postMethod } from '../../api/axiosInstance'
import { finishLogin } from '../../redux/store'
import { Terms, Feedback, Forgot, DeviceNotice } from './AuthControls'
import retailStore from '../../assets/retail-store.svg'
import lightLogo from '../../assets/zenxpos_light_logo.png'
import darkLogo from '../../assets/loginZenxpos.png'
import './Login.css'
import Register from './Register'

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
  // Same key the dashboard reads, so the choice carries over after sign in.
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('zenxpos-theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try {
      localStorage.setItem('zenxpos-theme', next)
    } catch {
      // Storage may be disabled in private browsing.
    }
  }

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
      // The server refuses restaurant accounts in the retail app.
      const result = await postMethod(api.zenxposLogin, { ...params, app: 'retail' })
      const user = result?.data?.user
      if (result?.success && isRestaurantAccount(user)) {
        // A server without the app check signed the account in: end that session here.
        if (user.token)
          await postMethod(api.zenxposLogout, {}, { headers: { Authorization: `Bearer ${user.token}` } }).catch(() => undefined)
        return showLoginErrorInline(RESTAURANT_ACCOUNT_MESSAGE)
      }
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
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
    <div className="retail-login" data-theme={theme}>
      <button type="button" className="login-theme" onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <div className="background-glow glow-one"></div>
      <div className="background-glow glow-two"></div>
      <div className="background-glow glow-three"></div>
      <div className="particle p1"></div>
      <div className="particle p2"></div>
      <div className="particle p3"></div>
      <div className="particle p4"></div>
      <main className="main-wrapper">
        <section className="left-panel">
          <div className="brand">
            <div className="brand-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="white"
                 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 4h2l2.2 11h10.9l2-8H6"/>
                <circle cx="9" cy="19" r="1.5"/>
                <circle cx="18" cy="19" r="1.5"/>
                <path d="M9 8h9M13.5 5v6"/>
              </svg>
            </div>
            <div>
              <img src={theme === 'dark' ? lightLogo : darkLogo} alt="ZenxPOS" width="338" height="82" className="brand-logo" />
              <div className="brand-subtitle">RETAIL MANAGEMENT</div>
            </div>
          </div>
          <div className="left-content">
            <span className="eyebrow">SMART BILLING. SMART BUSINESS.</span>
            <h1>Manage Your Retail Business <span>Smarter.</span></h1>
            <p>
              Simplify billing, manage inventory and track your
              business performance with one powerful retail solution.
            </p>
            <div className="illustration">
              <img src={retailStore} alt="" />
              <div className="floating-card sales-card">
                <small>Sales Overview</small>
                <strong>↗ Business Growth</strong>
              </div>
              <div className="floating-card stock-card">
                <small>Inventory</small>
                <strong>✓ Stock Managed</strong>
              </div>
            </div>
          </div>
          <div className="left-footer">
            © {new Date().getFullYear()} ZenxPOS. All rights reserved.
          </div>
        </section>
        <section className="right-panel">
          <div className="login-box">
            <header className="login-heading">
              <div className="welcome">{register ? 'Get started' : 'Welcome back'}</div>
              <h2>{register ? 'Register your business' : 'Sign In'}</h2>
              <p>{register ? 'Enter your business details to get started.' : 'Enter your credentials to access your account.'}</p>
            </header>
            <div className="mode-selector" role="group" aria-label="Account access">
              <button type="button" className={!register ? 'mode-btn active' : 'mode-btn'} aria-pressed={!register} onClick={() => setRegister(false)}>
                <LogIn className="mr-1 inline" size={16} /> Login
              </button>
              <button type="button" disabled={busy} className={register ? 'mode-btn active' : 'mode-btn'} aria-pressed={register} onClick={() => setRegister(true)}>
                <UserPlus className="mr-1 inline" size={16} /> Register
              </button>
            </div>
            {register ? <Register close={() => setRegister(false)} /> : <form onSubmit={submit}>
              <div className="form-group">
                <label htmlFor="login-username">Email or mobile number</label>
                <div className="input-wrap">
                  <UserRound className="input-icon" size={16} />
                  <input id="login-username" autoComplete="username" placeholder="Email or mobile number"
                    maxLength={/^\d/.test(emailOrMobile) ? 10 : 50} value={emailOrMobile} onChange={e => handleEmailOrMobileChange(e.target.value)} />
                </div>
                <Feedback error={emailOrMobileError} />
              </div>
              <div className="form-group">
                <label htmlFor="login-password">Password</label>
                <div className="input-wrap">
                  <LockKeyhole className="input-icon" size={16} />
                  <input id="login-password" placeholder="Enter your password" name="password" autoComplete="current-password"
                    type={visible ? 'text' : 'password'} onChange={() => setPasswordError('')} />
                  <button type="button" className="show-password" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
                    {visible ? 'HIDE' : 'SHOW'}
                  </button>
                </div>
                <Feedback error={passwordError} />
              </div>
              <div className="form-options">
                <Terms defaultChecked className="terms [&_label]:gap-2" />
                <button type="button" onClick={() => setForgot(true)}>Forgot Password?</button>
              </div>
              <button disabled={busy} className="sign-in">{busy ? 'Signing in...' : 'Sign In  →'}</button>
            </form>}
            <div className="login-footer">
              Powered by <strong>Slifax Pvt Ltd</strong> &nbsp; &middot; &nbsp; Retail Management Platform
            </div>
          </div>
        </section>
      </main>
      {forgot && <Forgot initial={emailOrMobile} close={() => setForgot(false)} />}
      {notice && <DeviceNotice notice={notice} close={() => setNotice(null)}
        proceed={() => login({ ...notice.params, signOutOtherDevice: true })} />}
    </div>
  </>
}
