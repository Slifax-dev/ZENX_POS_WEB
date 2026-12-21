import './Workspace.css'
import { ICON_MAP, iconUrl } from './icons'
import { useEffect, useCallback, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ChevronDown, ArrowLeftRight, LockKeyhole } from 'lucide-react'
import { toast } from 'sonner'
import lightLogo from '../assets/zenxpos_light_logo.png'
import api from '../api/apiServices'
import { getMethod } from '../api/axiosInstance'
import { updateUser } from '../redux/authSlice'
import { hasFeaturePermission } from '../utils/permissions'
import { ROUTE_MAP, buildMenu, purchaseScreens } from './menu'
import { version } from '../../package.json'
import Dashboard from './Dashboard'
import AccountDialog from './AccountDialog'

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

function Drawer({ groups, current, switchTo, locked, trial, onClose, open }) {
  const [expanded, setExpanded] = useState(
    groups.find((g) => g.items.some((i) => i.path === current.path))?.title
  )
  return (
    <div className="retail-drawer flex h-full flex-col text-white">
      <div className="flex h-20 shrink-0 items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="brand-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 4h2l2.2 11h10.9l2-8H6" />
              <circle cx="9" cy="19" r="1.5" />
              <circle cx="18" cy="19" r="1.5" />
              <path d="M9 8h9M13.5 5v6" />
            </svg>
          </div>
          <div>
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
          className="p-2 lg:hidden"
          aria-label="Close menu"
          onClick={onClose}
        >
          ✕
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {current.area && (
          <p className="p-3 text-xs tracking-widest text-blue-200">PURCHASE</p>
        )}
        {groups.map(({ title, items }) => {
          const multiple = items.length > 1
          const show = !multiple || expanded === title
          return (
            <div key={title} className="mb-1">
              {multiple && (
                <button
                  aria-expanded={show}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-3 font-semibold hover:bg-white/10"
                  onClick={() => setExpanded(show ? null : title)}
                >
                  {title}
                  <ChevronDown size={16} className={show ? 'rotate-180' : ''} />
                </button>
              )}
              {show &&
                items.map((item) => {
                  const active = item.path === current.path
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
                      onClick={onClose}
                      aria-current={active ? 'page' : undefined}
                      className={
                        'flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ' +
                        (multiple ? 'ml-3 ' : '') +
                        (active ? 'retail-active' : 'hover:bg-white/10')
                      }
                    >
                      <img
                        className="size-5 object-contain"
                        alt=""
                        src={iconUrl(file)}
                      />
                      {item.label}
                    </Link>
                  )
                })}
            </div>
          )
        })}
      </nav>
      {switchTo && (
        <Link
          to={switchTo}
          onClick={onClose}
          className="mx-3 flex items-center gap-3 rounded-xl bg-white/10 p-3 text-sm hover:bg-white/15"
        >
          {locked && !current.area ? (
            <LockKeyhole size={18} />
          ) : (
            <ArrowLeftRight size={18} />
          )}
          <div>
            Switch to {current.area ? 'Masters' : 'Purchase'}
            <p className="text-xs text-blue-200">
              {current.area
                ? 'Billing, masters, stock, reports'
                : locked
                ? 'Upgrade to Premium'
                : trial
                ? 'Free trial · ends ' + trial
                : 'PO, GRN, invoices, returns'}
            </p>
          </div>
        </Link>
      )}
      <div className="flex items-center justify-between px-5 py-4">
        <button
          className="text-xs text-blue-200"
          onClick={() => open('About ZenxPOS')}
        >
          ZenxPOS Web v{version}
        </button>
        <button onClick={() => open('Logout')} aria-label="Logout">
          <img src={iconUrl('LogoutIcon')} className="size-5" alt="" />
        </button>
      </div>
    </div>
  )
}

function Header({ user, title, menu, open, renewal }) {
  return (
    <header className="flex min-h-20 items-center gap-3 border-b border-white/15 bg-white/5 px-4 sm:px-7">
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
        <p className="truncate font-bold">{user.businessName || 'ZenxPOS'}</p>
        <p className="truncate text-xs text-[#b7c8e1]">
          {[user.city, user.address].filter(Boolean).join(', ')}
        </p>
      </div>
      <h1 className="hidden flex-1 text-lg font-bold xl:block">{title}</h1>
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
          <img
            className="size-10 rounded-full bg-white/10 p-2"
            alt=""
            src={iconUrl('account')}
          />
          <span className="hidden max-w-40 truncate sm:block">
            {user.name || user.userName}
          </span>
          <img className="size-3" alt="" src={iconUrl('UpArrow')} />
        </summary>
        <div className="absolute right-0 z-20 mt-3 w-52 rounded-xl border border-white/15 bg-[#22395e] p-2 shadow-xl">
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
                className="block w-full rounded-lg p-3 text-left text-sm hover:bg-white/10"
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

export default function Workspace({ renewal }) {
  const user = useSelector((s) => s.auth.user) ?? { permissions: [] }
  const dispatch = useDispatch()
  const { pathname } = useLocation()
  const [plan, setPlan] = useState({})
  const [drawer, setDrawer] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [dialog, setDialog] = useState('')
  const home = renewal ? '/renewal' : '/dashboard'
  useEffect(() => {
    if (renewal) return
    let live = true
    function refresh() {
      getMethod(api.zenxposCurrentPlan)
        .then((r) => {
          if (live && r.data) setPlan(r.data)
        })
        .catch(() => {})
      if (pathname === '/dashboard')
        getMethod(api.zenxposGetPermissions)
          .then((r) => {
            const latest = r.data?.user
            if (live && r.success && latest)
              dispatch(
                updateUser({ ...latest, permissions: latest.permissions || [] })
              )
          })
          .catch(() => {
            if (live) toast.warning('Could not refresh permissions.')
          })
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      live = false
      window.removeEventListener('focus', refresh)
    }
  }, [dispatch, pathname, renewal])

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
  const current = pages.find((i) => i.path === pathname) || pages[0]
  const canSee = hasFeaturePermission(user.permissions, 'Dashboard')
  const close = () => setDrawer(false)
  const open = useCallback((name) => {
    setDrawer(false)
    setDialog((prev) => prev || name)
  }, [])
  const sidebar = (
    <Drawer
      key={pathname}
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
    />
  )
  return (
    <div className="retail-workspace flex min-h-dvh">
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
      />
      {!collapsed && (
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 lg:block">
          {sidebar}
        </aside>
      )}
      {drawer && (
        <dialog
          ref={(node) => {
            if (node && !node.open) node.showModal()
          }}
          onCancel={close}
          onClick={(e) => {
            if (e.target === e.currentTarget) close()
          }}
          className="m-0 bg-[#172b50] h-dvh max-h-none w-72 backdrop:bg-slate-950/50"
        >
          {sidebar}
        </dialog>
      )}
      <div className="min-w-0 flex-1">
        <Header
          user={user}
          title={current.label}
          renewal={renewal}
          open={open}
          menu={() =>
            window.matchMedia('(min-width: 64rem)').matches
              ? setCollapsed(!collapsed)
              : setDrawer(true)
          }
        />
        <main className="mx-auto max-w-[1680px] p-4 sm:p-6">
          <Routes>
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
                          className="block font-semibold text-blue-200 underline"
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
          close={() => setDialog('')}
          plan={plan}
          setPlan={setPlan}
          user={user}
          pages={pages}
        />
      )}
    </div>
  )
}
