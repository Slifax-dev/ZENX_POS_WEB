import axios from 'axios'
import { toast } from 'sonner'
import api from './apiServices.js'
import { syncServerClock } from '../utils/serverClock.js'

if (!api.Base_URL) throw new Error('Missing VITE_API_BASE_URL')

const client = axios.create({
  baseURL: api.Base_URL,
  timeout: 20000,
  headers: { Accept: 'application/json' },
})

let token = null
export function setAuthToken(value) {
  token = value || null
}

export const sessionEvents = new EventTarget()

client.interceptors.request.use(config => {
  const target = new URL(client.getUri(config))
  if (target.origin !== new URL(api.Base_URL).origin) {
    throw new Error('Unexpected API origin')
  }
  const path = target.pathname.slice(1)
  if (token && path !== api.zenxposLogin && path !== api.zenxposForgot) {
    config.headers.set('Authorization', 'Bearer ' + token)
  }
  return config
})

client.interceptors.response.use(response => {
  const user = response.data?.data?.user
  syncServerClock({
    serverTime: response.headers['x-server-time'] ?? user?.serverTime,
    timeZone: response.headers['x-time-zone'] ?? user?.timeZone,
  })
  return response
}, error => {
  const { status, data } = error.response ?? {}
  const config = error.config
  // Ignore stale failures from requests sent before a new login.
  const current = token && config?.headers?.Authorization === 'Bearer ' + token
  if (current && status === 401 &&
      new URL(client.getUri(config)).pathname !== '/' + api.zenxposLogout) {
    setAuthToken(null)
    sessionEvents.dispatchEvent(new Event('sessionExpired'))
  }
  if (status === 422 && (!config?.headers?.Authorization || current) &&
      (data?.data?.code === 'CONTRACT_EXPIRED' ||
       data?.errors === 'Client account is inactive or contract expired.')) {
    sessionEvents.dispatchEvent(new Event('renewalRequired'))
  }
  if (!error.response && error.request && !axios.isCancel(error)) {
    toast.error('Unable to reach the server. Check your connection and try again.', {
      id: 'network-error',
    })
  }
  return Promise.reject(error)
})

export async function getMethod(url, params) {
  return (await client.get(url, { params })).data
}

export async function postMethod(url, params, config) {
  return (await client.post(url, params, config)).data
}

// Legacy servers use GET for clear cart and day close.
export async function changeMethod(url, params = {}) {
  try {
    return await postMethod(url, params)
  } catch (error) {
    if (error.response?.status === 404) return getMethod(url, params)
    throw error
  }
}

export default client

export async function downloadFile(url){return (await client.get(url,{responseType:'blob'})).data}
