import { lazy, Suspense, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Navigation } from './browser'
import { reports, childrenOf } from './routes'
const Report = lazy(() => import('./screens/DataReportScreen'))
const sources = import.meta.glob([
  './screens/*.jsx',
  './screens/purchase/*.jsx',
])
const screens = Object.fromEntries(
  Object.entries(sources).map(([path, load]) => [
    path.split('/').pop().replace('.jsx', ''),
    lazy(load),
  ])
)
export default function Module({ page, pages, open, plan, showDrawer }) {
  const go = useNavigate(),
    location = useLocation()
  const state = location.state || {}
  const child = childrenOf[page.name]
  const name = child && state.child === child ? child : page.name
  const navigation = useMemo(() => {
    const route = { name, params: location.state?.params || {} }
    const navigate = (target, params) => {
      if (target === 'SubscriptionScreen') return go('/subscription')
      if (target === 'Login') return go('/login', { replace: true })
      if (child && target === child)
        return go(page.path, { state: { child, params } })
      const next = pages.find((p) => p.name === target)
      if (!next) return toast.error('This screen is unavailable for your role.')
      return go(next.path, { state: { params } })
    }
    return {
      navigate,
      route,
      open,
      openDrawer: showDrawer,
      reset: () => go('/login', { replace: true }),
      getState: () => ({ routeNames: pages.map((p) => p.name) }),
      plan: {
        trial: plan?.trial || { active: false },
        canRequest: !!plan?.canRequest,
      },
    }
  }, [
    name,
    location.state,
    child,
    go,
    open,
    showDrawer,
    page.path,
    pages,
    plan,
  ])
  const Screen = reports[name] ? Report : screens[name]
  return (
    <Navigation.Provider value={navigation}>
      <div
        className="web-module"
        style={{
          height: 'calc(100dvh - 115px)',
          minHeight: 490,
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--card-bg)',
          border: 'var(--line)',
          boxShadow: 'var(--shadow)',
          color: 'var(--text-color)',
          overflow: 'auto',
          borderRadius: 12,
        }}
      >
        <Suspense fallback={<p>Loading {page.label}…</p>}>
          <Screen
            key={location.key}
            route={navigation.route}
            navigation={navigation}
            kind={reports[name]}
          />
        </Suspense>
      </div>
    </Navigation.Provider>
  )
}
