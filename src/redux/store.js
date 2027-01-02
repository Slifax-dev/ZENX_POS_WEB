import { rememberScreen, takeScreen } from '../utils/resume'
import { configureStore } from '@reduxjs/toolkit'
import { toast } from 'sonner'
import api from '../api/apiServices.js'
import { isRestaurantAccount, RESTAURANT_ACCOUNT_MESSAGE } from '../utils/restaurantAccount.js'
import { getMethod, postMethod, sessionEvents, setAuthToken } from '../api/axiosInstance.js'
import auth, { startRestore, setUser, clearUser, requireRenewal } from './authSlice.js'
import roleAccess, { clearBillingAccessRole, setRoleFeatures, setBillingAccessRole } from './roleAccessSlice.js'

export const store = configureStore({ reducer: { auth, roleAccess }, devTools: false })
const key = 'zenxpos.token'
let previous = store.getState().auth
let version = 0

async function loadAccess(roleId, requestVersion) {
  try {
    const result = await postMethod(api.zenxposGetRoleAccessLevels, { roleId })
    if (version === requestVersion && result?.success && result.data) {
      store.dispatch(setRoleFeatures(result.data.features))
      if (!result.data.billingAccess) return
      store.dispatch(setBillingAccessRole(result.data.billingAccess))
    }
  } catch {
    if (version === requestVersion) toast.error('Unable to load billing permissions.')
  }
}

store.subscribe(() => {
  const current = store.getState().auth
  const old = previous
  previous = current
  if (current.user !== old.user) {
    try {
      if (current.user) sessionStorage.setItem('zenxpos.user', JSON.stringify(current.user))
      else sessionStorage.removeItem('zenxpos.user')
    } catch { toast.warning('Unable to cache profile.') }
  }
  if (current.token !== old.token) {
    setAuthToken(current.token)
    try {
      if (current.token) sessionStorage.setItem(key, current.token)
      else sessionStorage.removeItem(key)
    } catch {
      toast.warning('Session storage unavailable. Sign in again after refresh.')
    }
  }
  if (current.token !== old.token || current.user?.roleId !== old.user?.roleId ||
      current.renewalRequired !== old.renewalRequired || current.permissions !== old.permissions) {
    version++
    store.dispatch(clearBillingAccessRole())
    if (current.isLoggedIn && !current.renewalRequired && current.user?.roleId) {
      void loadAccess(current.user.roleId, version)
    }
  }
})

function expire() {
  const auth = store.getState().auth
  if (!auth.renewalRequired && window.location.pathname !== '/login') {
    let user = auth.user
    if (auth.restoring && !user) {
      try { user = JSON.parse(sessionStorage.getItem('zenxpos.user')) } catch { /* No stored profile. */ }
    }
    rememberScreen(user, window.location.pathname)
  }
  store.dispatch(clearUser())
  try { sessionStorage.removeItem('zenxpos.user') } catch { /* Storage disabled */ }
}
function renew() { store.dispatch(requireRenewal()) }
sessionEvents.addEventListener('sessionExpired', expire)
sessionEvents.addEventListener('renewalRequired', renew)
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    sessionEvents.removeEventListener('sessionExpired', expire)
    sessionEvents.removeEventListener('renewalRequired', renew)
  })
}

export async function restoreSession() {
  let token
  try {
    token = sessionStorage.getItem(key)
  } catch {
    return
  }
  if (!token || store.getState().auth.token) return
  let saved
  try { saved = JSON.parse(sessionStorage.getItem('zenxpos.user')) } catch { /* Refresh from server */ }
  // Show the cached session at once; the server check below runs behind the open page.
  if (saved && !isRestaurantAccount(saved)) store.dispatch(setUser({ user: saved, token }))
  else store.dispatch(startRestore(token))
  const renewal = store.getState().auth.renewalRequired
  // False once the user signed out, or a request flagged renewal, while we waited.
  const pending = () => {
    const state = store.getState().auth
    return state.token === token && state.renewalRequired === renewal
  }
  try {
    const response = await getMethod(api.zenxposGetPermissions)
    if (!pending()) return
    // Restaurant accounts signed in before the retail app refused them.
    if (isRestaurantAccount(response?.data?.user ?? saved)) {
      await postMethod(api.zenxposLogout, {}).catch(() => undefined)
      expire()
      toast.error(RESTAURANT_ACCOUNT_MESSAGE)
      return
    }
    if (response?.success && response.data?.user) {
      store.dispatch(setUser({ user: { ...saved, ...response.data.user, permissions: response.data.user.permissions || [] }, token }))
    } else expire()
  } catch (error) {
    if (!pending()) return
    if (saved && !error.response) store.dispatch(setUser({ user: saved, token }))
    else expire()
  }
}

function expiry(user) {
  return user?.contract?.endDate || user?.endDate || user?.expiryDate ||
    user?.licenseExpiryDate || user?.subscriptionEndDate
}

export async function finishLogin(user) {
  const token = user.token
  store.dispatch(startRestore(token))
  let licenseExpiryDate = expiry(user)
  if (!licenseExpiryDate) {
    try {
      licenseExpiryDate = expiry((await getMethod(api.zenxposGetProfile))?.data)
    } catch {
      // Profile enrichment is optional. The interceptor handles revoked sessions.
    }
  }
  const auth = store.getState().auth
  if (auth.token !== token) return
  store.dispatch(setUser({ token, resumePath: takeScreen(user), user: {
    ...user, licenseExpiryDate, renewalRequired: auth.renewalRequired || Boolean(user.renewalRequired),
  } }))
}
