import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { toast } from 'sonner'
import logo from './assets/zenxpos_logo.png'
import Login from './pages/auth/Login'
import api from './api/apiServices'
import { postMethod } from './api/axiosInstance'
import { clearUser } from './redux/authSlice'

function Home({ user, renewal }) {
  const dispatch = useDispatch()
  const [busy, setBusy] = useState(false)
  async function logout() {
    setBusy(true)
    try {
      await postMethod(api.zenxposLogout, {}, { timeout: 5000 })
    } catch {
      toast.warning('Signed out locally. Server sign-out could not be confirmed.')
    } finally {
      dispatch(clearUser())
    }
  }
  return (
    <main className="min-h-dvh bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
        <img src={logo} alt="ZenxPOS" className="w-32" />
        <button disabled={busy} onClick={logout} className="cursor-pointer rounded-lg border border-primary px-4 py-2 font-semibold">{busy ? 'Signing out...' : 'Sign out'}</button>
      </header>
      <section className="mx-auto max-w-6xl p-8">
        <h1 className="text-3xl font-bold">{renewal ? 'Subscription renewal required' : 'Dashboard'}</h1>
        <p className="mt-3">{renewal ? 'Contact your store administrator to renew the subscription.' : 'Welcome, ' + (user?.name || user?.userName || 'you are signed in') + '.'}</p>
      </section>
    </main>
  )
}

import offline from './assets/noInternet.jpg'
import { restoreSession } from './redux/store'

let startup
export default function App() {
  const [online, setOnline] = useState(navigator.onLine)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  useEffect(() => {
    if (!online) return
    startup ??= restoreSession().then(() => new Promise(resolve => setTimeout(resolve, 1500)))
    startup.then(() => setReady(true))
  }, [online])
  return <>
    {!online && <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="max-w-sm">
        <img className="mx-auto max-h-64" src={offline} alt="" />
        <h1 className="text-2xl font-bold">You're Offline</h1>
        <p className="my-4">Check your Wi-Fi or mobile data. We'll continue automatically.</p>
        <button className="primary" onClick={() => navigator.onLine ? setOnline(true) : toast.error('No internet connection')}>Try Again</button>
      </div>
    </main>}
    <div hidden={!online}>
      {ready ? <Navigation /> : <Splash />}
    </div>
  </>
}

function Splash() {
  return <main className="auth-bg grid min-h-dvh place-items-center">
    <img src={logo} alt="ZenxPOS" className="w-[85%] max-w-[350px] landscape:max-w-[600px]" />
  </main>
}

function Navigation() {
  const { restoring, isLoggedIn, renewalRequired, user } = useSelector(state => state.auth)
  if (restoring) return <Splash />
  const path = renewalRequired ? '/renewal' : isLoggedIn ? '/dashboard' : '/login'
  return (
    <BrowserRouter>
      <Routes>
        <Route path={path} element={path === '/login' ? <Login /> : <Home user={user} renewal={renewalRequired} />} />
        <Route path="*" element={<Navigate to={path} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
