import {disconnectPrinter} from './printer'
import LoginAlerts from './LoginAlerts'
import { useIdleSignOut } from './useIdleSignOut'
import './Workspace.css'
import { destinationNames } from './destinationNames'
import { ICON_MAP, iconUrl } from './icons'
import { lazy, Suspense, useEffect, useCallback, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from 'react-router-dom'
import {
  Sun,
  Moon,
  Search,
  PanelLeftOpen,
  X,
  Layers3,
  ChartNoAxesCombined,
  Boxes,
  Wallet,
  PackageOpen,
  Undo2,
  Tags,
  LayoutGrid,
  ChevronDown,
  ArrowLeftRight,
  Info,
  LogOut,
  UserRound,
  UsersRound,
  Building2,
  LockKeyhole,
} from 'lucide-react'
import { toast } from 'sonner'
import mainLogo from '../assets/mainLogo.png'
import lightLogo from '../assets/zenxpos_light_logo.png'
import api from '../api/apiServices'
import { getMethod } from '../api/axiosInstance'
import { updateUser } from '../redux/authSlice'
import { hasFeaturePermission } from '../utils/permissions'
import { ROUTE_MAP, buildMenu, purchaseScreens } from './menu'
import Dashboard from './Dashboard'
import AccountDialog from './AccountDialog'

const Destination = lazy(() => import('./Destination'))

const About = lazy(() => import('./About'))
const Subscription = lazy(() => import('./Subscription'))
const groupOrder = [
  undefined,
  'Masters',
  'Orders & Receiving',
  'Returns & Notes',
  'Supplier Payments',
  'Reports',
]
const pathFor = (name) =>
  '/' +
  name
    .replace(/Screen$/, '')
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
const posItem = (label) => ({
  label,
  name: ROUTE_MAP[label],
  path: pathFor(ROUTE_MAP[label]),
})

const sectionIcons = {
  Masters: Layers3,
  Reports: ChartNoAxesCombined,
  Stock: Boxes,
  Expenses: Wallet,
  'Orders & Receiving': PackageOpen,
  'Returns & Notes': Undo2,
  'Supplier Payments': Wallet,
  Promotions: Tags,
}

const lightMenuIcons = {
  'Business Profile': Building2,
  Teams: UsersRound,
  'Sales Man': UserRound,
}

function Drawer({
  theme,
  groups,
  current,
  switchTo,
  purchaseOff,
  locked,
  trial,
  onClose,
  open,
  compact,
  expand,
}) {
  const activeGroup = groups.find((g) => g.items.some((i) => i.path === current.path))
  const [expanded, setExpanded] = useState(activeGroup?.title)
  const [previousPath, setPreviousPath] = useState(current.path)
  if (previousPath !== current.path) {
    setPreviousPath(current.path)
    if (activeGroup?.items.length > 1) setExpanded(activeGroup.title)
  }
  const [search, setSearch] = useState('')
  const query = compact ? '' : search.trim().toLowerCase()
  const filtered = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        (group.title + ' ' + item.label).toLowerCase().includes(query)
      ),
    }))
    .filter((group) => group.items.length)
  const mode = current.area ? 'Switch to Masters' : 'Switch to Purchase'
  const hint = current.area
    ? 'Billing, masters, stock, reports'
    : locked
    ? 'Upgrade to Premium'
    : trial
    ? 'Trial ends ' + trial
    : 'PO, GRN, invoices, returns'
  return (
    <div className="retail-drawer" data-compact={compact}>
      <div className="drawer-brand relative flex h-(--header-height) shrink-0 items-center justify-center">
        <div className="flex items-center gap-3">
          <svg className="brand-icon" viewBox="80 64 352 384" aria-hidden="true">
            <defs>
              {/* Both blues have low red values. Fade the white background to transparent. */}
              <filter id="drawer-logo-background" colorInterpolationFilters="sRGB">
                <feColorMatrix values="1 0 0 0 0
                                       0 1 0 0 0
                                       0 0 1 0 0
                                      -1.5 0 0 1.5 0" />
              </filter>
            </defs>
            <image href={mainLogo} width="512" height="512" filter="url(#drawer-logo-background)" />
          </svg>
          <div className="flex flex-col items-center">
            <img
              src={lightLogo}
              alt="ZenxPOS"
              width="338"
              height="82"
              className="brand-logo"
            />
            <div className="brand-subtitle">RETAIL MANAGEMENT</div>
          </div>
        </div>
        <button
          className="absolute right-2 p-2 lg:hidden"
          aria-label="Close menu"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      {compact ? (
        <button
          className="drawer-row"
          aria-label="Expand menu"
          title="Expand menu"
          onClick={expand}
        >
          <PanelLeftOpen size={19} />
        </button>
      ) : (
        <label className="flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--input-bg)] px-3 py-2.5 text-[color:var(--muted-color)] focus-within:border-blue-400">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search menu"
            placeholder="Search menu"
            className="min-w-0 flex-1 text-[13px] text-[color:var(--text-color)] outline-none placeholder:text-[color:var(--muted-color)]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && search) {
                e.preventDefault()
                setSearch('')
              }
            }}
          />
        </label>
      )}
      <nav
        className="min-h-0 flex-1 space-y-1 overflow-y-auto"
        aria-label="Main menu"
      >
        {!compact && (
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-[color:var(--muted-color)]">
            {query ? 'Results' : current.area ? 'Purchase' : 'Main menu'}
          </p>
        )}
        {!filtered.length && (
          <p className="px-3 text-sm text-[color:var(--muted-color)]">
            No matching screens
          </p>
        )}
        {filtered.map(({ title, items }) => {
          const group = items.length > 1
          const show = !group || (!compact && (query || expanded === title))
          const Icon = sectionIcons[title] || LayoutGrid
          return (
            <div key={title}>
              {group && !query && (
                <button
                  className="drawer-row"
                  title={title}
                  aria-label={title}
                  aria-expanded={!!show}
                  data-selected={items.some((i) => i.path === current.path)}
                  onClick={() => {
                    if (compact) expand()
                    setExpanded(show ? null : title)
                  }}
                >
                  <Icon size={19} />
                  {!compact && (
                    <>
                      {title}
                      <ChevronDown
                        size={15}
                        className={show ? 'ml-auto rotate-180' : 'ml-auto'}
                      />
                    </>
                  )}
                </button>
              )}
              {show && (
                <div className={group && !query ? 'drawer-children' : ''}>
                  {items.map((item) => {
                    const active = item.path === current.path
                    const OutlineIcon = theme === 'light' && !active && lightMenuIcons[item.label]
                    const icon = ICON_MAP[item.label]
                    const file =
                      item.icon ||
                      (active && icon?.active) ||
                      icon?.default ||
                      'HelpIcon'
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        aria-label={item.label}
                        title={item.label}
                        onClick={() => {
                          setSearch('')
                          onClose()
                        }}
                        aria-current={active ? 'page' : undefined}
                        className="drawer-row"
                      >
                        {OutlineIcon ? (
                          <OutlineIcon size={19} strokeWidth={1.6} aria-hidden="true" />
                        ) : (
                          <img
                            className="size-[19px] shrink-0 object-contain"
                            alt=""
                            src={iconUrl(file)}
                          />
                        )}
                        {!compact && item.label}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </nav>
      <div className="space-y-3">
        {purchaseOff && !current.area && (
          <button
            type="button"
            className="drawer-row drawer-switch w-full text-left opacity-70"
            aria-label="Switch to Purchase"
            title="Switch to Purchase"
            onClick={() => open('Purchase off')}
          >
            <LockKeyhole size={20} />
            {!compact && (
              <div>
                Switch to Purchase
                <p className="mt-1 text-[11px] font-normal text-[color:var(--muted-color)]">
                  Upgrade your plan to use it
                </p>
              </div>
            )}
          </button>
        )}
        {switchTo && (
          <Link
            to={switchTo}
            onClick={onClose}
            className="drawer-row drawer-switch"
            aria-label={mode}
            title={mode}
          >
            {locked && !current.area ? (
              <LockKeyhole size={20} />
            ) : (
              <ArrowLeftRight size={20} />
            )}
            {!compact && (
              <div>
                {mode}
                <p className="mt-1 text-[11px] font-normal text-[color:var(--muted-color)]">
                  {hint}
                </p>
              </div>
            )}
          </Link>
        )}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-color)] pt-3">
          {!compact && (
            <Link
              to="/about"
              onClick={onClose}
              aria-current={current.path === '/about' ? 'page' : undefined}
              className="drawer-row drawer-about min-w-0 flex-1"
            >
              <Info size={19} aria-hidden="true" />
              <span>About ZenxPOS</span>
            </Link>
          )}
          <button
            className="drawer-logout grid h-10 w-11 place-items-center rounded-xl bg-red-400/10 text-white hover:bg-red-400/20"
            onClick={() => open('Logout')}
            aria-label="Logout"
            title="Logout"
          >
            <LogOut size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}

const headerTitles = {
  BillingScreen: 'SALES/BILLING',
  AuditLogScreen: 'AUDIT LOG REPORT',
  AddStockAdjustmentScreen: 'Stock Adjustments',
  AddStockTransferInScreen: 'Transfer-IN',
  AddStockTransferOutScreen: 'Transfer-OUT',
}

function Header({ theme, toggleTheme, user, title, menu, open, renewal }) {
  return (
    <header className="sticky top-0 z-30 flex h-(--header-height) items-center gap-3 border-b border-[var(--border-color)] px-4 sm:px-7">
      <button aria-label="Toggle menu" onClick={menu}>
        <img className="size-6" alt="" src={iconUrl('menuIcon')} />
      </button>
      {user.logo && (
        <img
          src={user.logo}
          alt=""
          className="hidden size-11 rounded-lg object-contain sm:block"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">
          {user.businessName || 'ZenxPOS'}
        </p>
        <p className="truncate text-xs text-[color:var(--muted-color)]">
          {[user.city, user.address].filter(Boolean).join(', ')}
        </p>
      </div>
      {title && (
        <h1 className="hidden flex-1 text-lg font-bold xl:block">{title}</h1>
      )}
      <button
        type="button"
        className="theme-toggle"
        aria-label={
          theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
        }
        onClick={toggleTheme}
      >
        {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
      </button>
      <details
        className="relative"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            e.currentTarget.open = false
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') e.currentTarget.open = false
        }}
      >
        <summary
          className="flex cursor-pointer items-center gap-2 font-semibold"
          aria-label="Account menu"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--input-bg)] text-[var(--text-color)]">
            <UserRound size={22} aria-hidden="true" />
          </span>
          <span className="hidden max-w-40 truncate text-sm sm:block">
            {user.name || user.userName}
          </span>
          <img className="size-3" alt="" src={iconUrl('UpArrow')} />
        </summary>
        <div className="absolute right-0 z-20 mt-3 w-52 rounded-xl border border-[var(--border-color)] bg-[var(--dropdown-bg)] p-2 shadow-xl">
          {[
            !renewal && 'Change Password',
            !renewal && user.isAdmin === 1 && 'Subscription',
            'Help & Support',
            'Logout',
          ]
            .filter(Boolean)
            .map((name) => (
              <button
                key={name}
                className="block w-full rounded-lg p-3 text-left text-sm hover:bg-[var(--table-hover)]"
                onClick={(e) => {
                  e.target.closest('details').open = false
                  open(name)
                }}
              >
                <img
                  className="mr-3 inline-block size-4"
                  alt=""
                  src={iconUrl(
                    {
                      'Change Password': 'PasswordIcon',
                      Subscription: 'card-account-details-outline',
                      'Help & Support': 'NewHelpIcon',
                      Logout: 'BlackLogoutIcon',
                    }[name]
                  )}
                />
                {name}
              </button>
            ))}
        </div>
      </details>
    </header>
  )
}

export default function Workspace({ resumePath, renewal }) {
  useIdleSignOut()
  useEffect(()=>()=>disconnectPrinter(),[])
  const user = useSelector((s) => s.auth.user) ?? { permissions: [] }
  const dispatch = useDispatch()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const canSubscribe = !renewal && user.isAdmin === 1
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('zenxpos-theme') === 'light'
        ? 'light'
        : 'dark'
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
  const [plan, setPlan] = useState({})
  const [drawer, setDrawer] = useState(false)
  const mobileScroll = useRef({})
  const showMobileMenu = useCallback((node) => {
    if (!node.open) node.showModal()
    const menu = node.querySelector('nav')
    const area = node.dataset.area
    menu.scrollTop = mobileScroll.current[area] ?? 0
    return () => {
      mobileScroll.current[area] = menu.scrollTop
    }
  }, [])
  const [collapsed, setCollapsed] = useState(false)
  const [dialog, setDialog] = useState('')
  const [renewals, setRenewals] = useState(0)
  // Plan being bought now (upgrade or switch); null renews the current plan.
  const [upgradePlan, setUpgradePlan] = useState(null)
  const [accessRevision, refreshAccess] = useState(0)
  const home = renewal ? '/renewal' : '/dashboard'
  useEffect(() => {
    if (renewal) return
    let live = true
    let request = 0
    function refresh() {
      getMethod(api.zenxposCurrentPlan)
        .then((r) => {
          if (live && r.data) setPlan(r.data)
        })
        .catch(() => {})
      if (
        pathname === '/dashboard' ||
        ['UserScreen', 'RoleMasterScreen', 'RoleAccessScreen'].some(
          (name) => pathname === pathFor(name)
        )
      ) {
        const current = ++request
        getMethod(api.zenxposGetPermissions)
          .then((r) => {
            const latest = r.data?.user
            if (live && current === request && r.success && latest)
              dispatch(
                updateUser({ ...latest, permissions: latest.permissions || [] })
              )
          })
          .catch(() => {
            if (live && current === request)
              toast.warning('Could not refresh permissions.')
          })
      }
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      live = false
      window.removeEventListener('focus', refresh)
    }
  }, [dispatch, pathname, renewal, accessRevision])

  const pos = renewal
    ? [
        {
          title: 'Renew Subscription',
          items: [{ label: 'Business Profile', path: home }],
        },
      ]
    : [
        { title: 'Dashboard', items: [posItem('Dashboard')] },
        ...buildMenu(user.permissions)
          .map((g) => ({
            ...g,
            items: g.items
              .filter(
                (i) =>
                  Object.hasOwn(ROUTE_MAP, i.label) &&
                  !['Dashboard', 'WhatsApp'].includes(i.label)
              )
              .map((i) => posItem(i.label)),
          }))
          .filter((g) => g.items.length),
        { title: 'WhatsApp', items: [posItem('WhatsApp')] },
      ]
  const hasPage = (name) => pos.some((group) => group.items.some((item) => item.name === name))
  if (!renewal && Number(user.businessTypeId) === 2 && hasPage('BillingScreen') && !hasPage('TableLayoutScreen')) {
    pos.push({ title: 'Table Layout', items: [posItem('Table Layout')] })
  }
  const locked = plan.locked?.includes('purchase')
  const allowed = purchaseScreens.filter(
    (i) =>
      !user.purchaseAccess || Number(user.purchaseAccess[i.area]?.view) === 1
  )
  const purchase = renewal
    ? []
    : groupOrder
        .map((group) => ({
          title: group || 'Purchase',
          items: allowed
            .filter((i) => i.group === group)
            .map((i) => ({ ...i, path: pathFor(i.name) })),
        }))
        .filter((g) => g.items.length)
  const pages = [...pos, ...purchase].flatMap((g) => g.items)
  const current =
    pathname === '/about'
      ? { path: pathname, name: 'AboutUsScreen' }
      : pathname === '/subscription' && canSubscribe
      ? { path: pathname, name: 'SubscriptionScreen' }
      : pages.find((i) => i.path === pathname) || pages[0]
  const canSee = hasFeaturePermission(user.permissions, 'Dashboard')
  const close = () => setDrawer(false)
  const open = useCallback((name) => {
    setDrawer(false)
    setDialog((prev) => prev || name)
  }, [])
  const sidebar = (compact) => (
    <Drawer
      key={current.area ? 'purchase' : 'main'}
      theme={theme}
      compact={compact}
      expand={() => setCollapsed(false)}
      current={current}
      groups={current.area ? purchase : pos}
      onClose={close}
      open={open}
      locked={locked}
      trial={
        plan.trial?.active &&
        plan.trial.onTrial?.includes('purchase') &&
        plan.trial.endsAt
      }
      switchTo={
        current.area
          ? home
          : purchase[0]?.items[0].path ||
            (locked && !renewal ? '/purchase-upgrade' : null)
      }
      // Purchase switched off for the store or the role: the switch stays and explains.
      purchaseOff={!renewal && !locked && !purchase.length}
    />
  )
  return (
    <div data-theme={theme} className="retail-workspace flex min-h-dvh [--header-height:68px]">
      {!dialog&&!renewal&&!['BillingScreen','BillBusterScreen'].includes(current.name)&&<LoginAlerts open={open}/>}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
      />
      <aside
        className={
          'sticky top-0 hidden h-dvh shrink-0 lg:block ' +
          (collapsed ? 'w-[78px]' : 'w-[258px]')
        }
      >
        {sidebar(collapsed)}
      </aside>
      {drawer && (
        <dialog
          data-drawer=""
          ref={showMobileMenu}
          data-area={current.area ? 'purchase' : 'main'}
          onCancel={close}
          onClick={(e) => {
            if (e.target === e.currentTarget) close()
          }}
          className="m-0 bg-[var(--dropdown-bg)] h-dvh max-h-none w-72 backdrop:bg-slate-950/50"
        >
          {sidebar(false)}
        </dialog>
      )}
      <div className="min-w-0 flex-1">
        <Header
          theme={theme}
          toggleTheme={toggleTheme}
          user={user}
          title={headerTitles[current.name]}
          renewal={renewal}
          open={(name) =>
            name === 'Subscription' ? navigate('/subscription') : open(name)
          }
          menu={() =>
            window.matchMedia('(min-width: 64rem)').matches
              ? setCollapsed(!collapsed)
              : setDrawer(true)
          }
        />
        <main className="has-[>.billing-page]:px-2! has-[>.billing-page]:py-1.5! max-[621px]:has-[>.billing-page]:py-2! mx-auto max-w-[1680px] p-4 sm:px-6 sm:py-5">
          <Routes>
            <Route
              path="/about"
              element={
                <Suspense fallback={<p>Loading About ZenxPOS...</p>}>
                  <About theme={theme} />
                </Suspense>
              }
            />
            {canSubscribe && (
              <Route
                path="/subscription"
                element={
                  <Suspense fallback={<p>Loading subscription?</p>}>
                    <Subscription
                      key={renewals}
                      renew={(plan) => {
                        setUpgradePlan(plan)
                        open('Renew subscription')
                      }}
                    />
                  </Suspense>
                }
              />
            )}
            {!renewal && (
              <Route
                path="/login"
                element={
                  <Navigate
                    replace
                    to={
                      resumePath === '/about' ||
                      (canSubscribe && resumePath === '/subscription') ||
                      pages.some((p) => p.path === resumePath)
                        ? resumePath
                        : home
                    }
                  />
                }
              />
            )}
            {pages.map((page) => (
              <Route
                key={page.path}
                path={page.path}
                element={
                  page.path === '/dashboard' ? (
                    <Dashboard
                      user={user}
                      pages={pages}
                      canSee={canSee}
                      open={open}
                    />
                  ) : destinationNames.includes(page.name) && !(page.area && locked) ? (
                    <Suspense fallback={page.name === 'BillingScreen' ? null : <p>Loading...</p>}>
                      <Destination
                        key={page.name}
                        onAccessChange={() => refreshAccess((n) => n + 1)}
                        purchaseLocked={Boolean(locked)} plan={{...plan,canRequest:canSubscribe}} showDrawer={()=>setDrawer(true)}
                        page={page}
                        pages={pages}
                        open={open}
                      />
                    </Suspense>
                  ) : (
                    <section className="space-y-4 retail-panel p-7">
                      <h2 className="text-xl font-bold">
                        {renewal ? 'Subscription renewal required' : page.label}
                      </h2>
                      <p>
                        {renewal
                          ? 'Contact your store administrator to renew the subscription.'
                          : page.area && locked
                          ? 'Purchase requires Premium.'
                          : 'Use the ZenxPOS mobile app for this screen. It isn’t available on the web yet.'}
                      </p>
                      {page.area && locked && (
                        <button
                          className="primary"
                          onClick={() => open('Purchase')}
                        >
                          View upgrade options
                        </button>
                      )}
                      {renewal && (
                        <button
                          className="primary"
                          onClick={() => open('Renew subscription')}
                        >
                          Renew Now
                        </button>
                      )}
                      {!renewal && (
                        <Link
                          className="block font-semibold text-[color:var(--muted-color)] underline"
                          to={home}
                        >
                          Back to Dashboard
                        </Link>
                      )}
                    </section>
                  )
                }
              />
            ))}
            {locked && !renewal && (
              <Route
                path="/purchase-upgrade"
                element={
                  <button className="primary" onClick={() => open('Purchase')}>
                    View Purchase upgrade options
                  </button>
                }
              />
            )}
            <Route path="*" element={<Navigate to={home} replace />} />
          </Routes>
        </main>
      </div>
      {dialog && (
        <AccountDialog
          title={dialog}
          close={() => {
            setDialog('')
            setUpgradePlan(null)
          }}
          upgradePlan={upgradePlan}
          onPlans={canSubscribe ? () => {
            setDialog('')
            navigate('/subscription')
          } : null}
          onRenewed={() => {
            setRenewals((n) => n + 1)
            window.dispatchEvent(new Event('zenx:renewed'))
          }}
          plan={plan}
          setPlan={setPlan}
          user={user}
          pages={pages}
        />
      )}
    </div>
  )
}

