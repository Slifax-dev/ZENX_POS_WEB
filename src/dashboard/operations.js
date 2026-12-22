import { useEffect, useState, useRef } from 'react'
import { toast } from 'sonner'
import { getMethod, postMethod } from '../api/axiosInstance'
import { format } from 'date-fns'
import { businessToday } from '../utils/serverClock'

export const today = () => format(businessToday(), 'yyyy-MM-dd')
export const displayDate = (date) => date.split('-').reverse().join('-')
export { isDayClosed as closed } from '../utils/businessDate'
export const money = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
export const active = { searchStr: '', status: 1, page: '' }
function message(e) {
  const detail =
    e.response?.data?.errors ?? e.response?.data?.message ?? e.message
  return typeof detail === 'object' && detail
    ? Object.values(detail).flat().join(' ')
    : String(detail || 'Request failed')
}
export async function result(request) {
  const raw = await request
  const r = Array.isArray(raw) ? raw[0] : raw
  if (!r?.success) throw Error(message({ response: { data: r } }))
  return r.data
}
export function useData(url, params) {
  const [version, bump] = useState(0)
  const [state, set] = useState({})
  const key = JSON.stringify([url, params, version])
  useEffect(() => {
    if (!url) return
    let live = true
    const [, body] = JSON.parse(key)
    result(body === null ? getMethod(url) : postMethod(url, body))
      .then((data) => {
        if (live) set({ key, data })
      })
      .catch((e) => {
        if (live) set({ key, error: message(e) })
      })
    return () => {
      live = false
    }
  }, [key, url])
  return {
    ...(state.key === key ? state : {}),
    loading: !!url && state.key !== key,
    refresh: () => bump((v) => v + 1),
  }
}
export function useAction() {
  const lock = useRef(false)
  const [busy, set] = useState(false)
  async function run(action) {
    if (lock.current) return
    lock.current = true
    set(true)
    try {
      await action()
    } catch (e) {
      toast.error(message(e))
    } finally {
      lock.current = false
      set(false)
    }
  }
  return { busy, run }
}
