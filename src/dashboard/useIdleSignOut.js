import { useEffect } from 'react'
import { sessionEvents } from '../api/axiosInstance'
export function useIdleSignOut() {
  useEffect(() => {
    let timer,
      deadline = 0,
      delay = 0
    function activity() {
      if (!delay) return
      if (deadline && Date.now() >= deadline) {
        clearTimeout(timer)
        sessionEvents.dispatchEvent(new Event('sessionExpired'))
        return
      }
      deadline = Date.now() + delay
      clearTimeout(timer)
      timer = setTimeout(activity, delay)
    }
    function configure() {
      clearTimeout(timer)
      deadline = 0
      let minutes
      try {
        minutes = Number(localStorage.getItem('sessionTimeoutMinutes'))
      } catch {
        return
      }
      delay =
        Number.isInteger(minutes) && minutes > 0 && minutes <= 1440
          ? minutes * 60000
          : 0
      activity()
    }
    function sync(e) {
      if (e.key === 'sessionTimeoutMinutes') configure()
    }
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart']
    events.forEach((k) => window.addEventListener(k, activity, true))
    window.addEventListener('storage', sync)
    window.addEventListener('sessionTimeoutMinutesUpdated', configure)
    configure()
    return () => {
      clearTimeout(timer)
      events.forEach((k) => window.removeEventListener(k, activity, true))
      window.removeEventListener('storage', sync)
      window.removeEventListener('sessionTimeoutMinutesUpdated', configure)
    }
  }, [])
}
