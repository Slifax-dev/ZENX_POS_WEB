import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { toast } from 'sonner'
import Login from './pages/auth/Login'
import offline from './assets/noInternet.jpg'
import Workspace from './dashboard/Workspace'

export default function App() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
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
      <div hidden={!online}><Navigation /></div>
    </>
  )
}

function Navigation() {
  const { restoring, isLoggedIn, renewalRequired, resumePath } = useSelector(
    (state) => state.auth
  )
  if (restoring) return null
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
              <Workspace resumePath={resumePath} key={path} renewal={renewalRequired} />
            }
          />
        )}
        <Route path="*" element={<Navigate to={path} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
