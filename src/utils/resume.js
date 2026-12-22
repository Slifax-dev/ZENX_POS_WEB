const key = 'zenx.resumeAfterLogin'
const resumeWindow = 12 * 60 * 60 * 1000
const userKey = (user) =>
  String(user?.id ?? user?.userId ?? user?.mobile ?? user?.email ?? '')

export function rememberScreen(user, path) {
  try {
    if (
      userKey(user) &&
      /^\/[a-z0-9-]+$/.test(path) &&
      !['/login', '/renewal'].includes(path)
    ) {
      sessionStorage.setItem(
        key,
        JSON.stringify({ user: userKey(user), path, at: Date.now() })
      )
    }
  } catch {
    /* Storage may be disabled. */
  }
}

export function takeScreen(user) {
  try {
    const raw = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    const saved = JSON.parse(raw)
    const age = Date.now() - saved?.at
    if (
      userKey(user) &&
      saved?.user === userKey(user) &&
      age >= 0 &&
      age <= resumeWindow &&
      /^\/[a-z0-9-]+$/.test(saved.path) &&
      saved.path !== '/login'
    )
      return saved.path
  } catch {
    /* Continue to the dashboard. */
  }
  return '/dashboard'
}
