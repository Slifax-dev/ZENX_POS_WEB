import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  user: null, token: null, permissions: [], isLoggedIn: false,
  restoring: false, renewalRequired: false,
}

function applyUser(state, user, permissions) {
  state.permissions = Array.isArray(permissions) ? permissions : []
  state.user = { ...user, permissions: state.permissions }
  delete state.user.token
  state.renewalRequired = Boolean(user.renewalRequired)
}

const auth = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    startRestore: (_, { payload }) => ({ ...initialState, restoring: true, token: payload }),
    setUser(state, { payload }) {
      const { user, token = user?.token, permissions = user?.permissions } = payload
      if (!user || typeof token !== 'string' || !token.trim()) return initialState
      applyUser(state, user, permissions)
      state.token = token
      state.resumePath = payload.resumePath
      state.isLoggedIn = true
      state.restoring = false
    },
    updateUser(state, { payload }) {
      if (!state.user) return
      const user = { ...state.user, ...payload }
      applyUser(state, user, user.permissions)
    },
    updatePermissions(state, { payload }) {
      if (state.user) applyUser(state, state.user, payload)
    },
    requireRenewal(state) {
      if (!state.token) return
      state.renewalRequired = true
      state.restoring = false
      if (state.user) state.user.renewalRequired = true
    },
    clearUser: () => initialState,
  },
})

export const { startRestore, setUser, updateUser, updatePermissions, requireRenewal, clearUser } = auth.actions
export default auth.reducer
