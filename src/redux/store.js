import { configureStore } from '@reduxjs/toolkit'
import { toast } from 'sonner'
import api from '../api/apiServices.js'
import { getMethod, postMethod, sessionEvents, setAuthToken } from '../api/axiosInstance.js'
import auth, { startRestore, setUser, clearUser, requireRenewal } from './authSlice.js'
import roleAccess, { clearBillingAccessRole, setBillingAccessRole } from './roleAccessSlice.js'

export const store = configureStore({ reducer: { auth, roleAccess }, devTools: false })
const key = 'zenxpos.token'
let previous = store.getState().auth
let version = 0

async function loadAccess(roleId, requestVersion) {
  try {
    const result = await postMethod(api.zenxposGetRoleAccessLevels, { roleId })
    if (version === requestVersion && result?.success && result.data?.billingAccess) {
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

function expire() { store.dispatch(clearUser()) }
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
  store.dispatch(startRestore(token))
  const pending = () => {
    const state = store.getState().auth
    return state.restoring && state.token === token
  }
  try {
    const response = await getMethod(api.zenxposGetPermissions)
    if (!pending()) return
    if (response?.success && response.data?.user) {
      store.dispatch(setUser({ user: response.data.user, token }))
    } else expire()
  } catch {
    if (pending()) expire()
  }
}
