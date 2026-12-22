import { lazy, Suspense, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { toast } from 'sonner'
import logo from './assets/zenxpos_logo.png'
import Login from './pages/auth/Login'
import offline from './assets/noInternet.jpg'
import { restoreSession } from './redux/store'

const Workspace = lazy(() => import('./dashboard/Workspace'))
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
    startup ??= restoreSession().then(
      () => new Promise((resolve) => setTimeout(resolve, 1500))
    )
    startup.then(() => setReady(true))
  }, [online])
  return (
    <>
      {!online && (
        <main className="grid min-h-dvh place-items-center p-6 text-center">
          <div className="max-w-sm">
            <img className="mx-auto max-h-64" src={offline} alt="" />
            <h1 className="text-2xl font-bold">You're Offline</h1>
            <p className="my-4">
              Check your Wi-Fi or mobile data. We'll continue automatically.
            </p>
            <button
              className="primary"
              onClick={() =>
                navigator.onLine
                  ? setOnline(true)
                  : toast.error('No internet connection')
              }
            >
              Try Again
            </button>
          </div>
        </main>
      )}
      <div hidden={!online}>{ready ? <Navigation /> : <Splash />}</div>
    </>
  )
}

function Splash() {
  return (
    <main className="auth-bg grid min-h-dvh place-items-center">
      <img
        src={logo}
        alt="ZenxPOS"
        className="w-[85%] max-w-[350px] landscape:max-w-[600px]"
      />
    </main>
  )
}

function Navigation() {
  const { restoring, isLoggedIn, renewalRequired, resumePath } = useSelector(
    (state) => state.auth
  )
  if (restoring) return <Splash />
  const path = renewalRequired
    ? '/renewal'
    : isLoggedIn
    ? '/dashboard'
    : '/login'
  return (
    <BrowserRouter>
      <Routes>
        {path === '/login' ? (
          <Route path="/login" element={<Login />} />
        ) : (
          <Route
            path="/*"
            element={
              <Suspense fallback={<Splash />}>
                <Workspace resumePath={resumePath} key={path} renewal={renewalRequired} />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<Navigate to={path} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
