import { subDays } from 'date-fns'

export function isDayClosed(value) {
  return ['true', '1'].includes(String(value).toLowerCase())
}

export function dashboardDate(today, yesterdayClosed) {
  return isDayClosed(yesterdayClosed) ? today : subDays(today, 1)
}
