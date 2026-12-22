import { useEffect, useState } from 'react'
import { getMethod } from '../api/axiosInstance'
import { result } from '../dashboard/operations'

export function usePurchaseData(path, params = {}, version = '') {
  const [state, set] = useState({})
  const [revision, bump] = useState(0)
  const key = JSON.stringify([path, params, version, revision])
  useEffect(() => {
    if (!path) return
    let live = true
    result(getMethod('api/purchase/' + path, JSON.parse(key)[1]))
      .then((data) => {
        if (live) set({ key, data })
      })
      .catch((e) => {
        if (live) set({ key, error: e.response?.data?.message || e.message })
      })
    return () => {
      live = false
    }
  }, [path, key])
  return {
    ...(state.key === key ? state : {}),
    loading: !!path && state.key !== key,
    refresh: () => bump((v) => v + 1),
  }
}
export function conversionText(row) {
  if (!row) return '—'
  if (row.purchaseUnit) return '1 ' + row.purchaseUnit + ' = ' + row.conversion
  return Number(row.conversion) !== 1 ? '× ' + row.conversion : '—'
}
export function fromServer(data) {
  return {
    suppliers: data?.suppliers || [],
    rows: Object.fromEntries(
      (data?.variants || []).map((v) => [v.variantId, v])
    ),
  }
}
