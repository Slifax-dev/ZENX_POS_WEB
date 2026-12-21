import { businessDateText, businessToday } from '../utils/serverClock'

const parseLicenseExpiryDate = (value) => {
  if (!value) return null
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value

  const source = String(value).trim()
  // YYYY-MM-DD (or the API's UTC-midnight form of it) is a calendar day; new Date() would
  // read it as UTC midnight and show the previous day west of UTC.
  const isoDay = source.match(/^(\d{4})-(\d{2})-(\d{2})(T00:00:00(\.0+)?Z)?$/)
  if (isoDay)
    return new Date(Number(isoDay[1]), Number(isoDay[2]) - 1, Number(isoDay[3]))
  // Any other moment is dated on the store's calendar, never the device's.
  const dayFirst =
    source.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/) ||
    (businessDateText(source) || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (!dayFirst) return null
  const parsed = new Date(
    Number(dayFirst[3]),
    Number(dayFirst[2]) - 1,
    Number(dayFirst[1])
  )

  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export const getLicenseDaysRemaining = (value) => {
  const expiryDate = parseLicenseExpiryDate(value)
  if (!expiryDate) return null

  const expiryDay = new Date(
    expiryDate.getFullYear(),
    expiryDate.getMonth(),
    expiryDate.getDate()
  )
  // Server date on the store's calendar; changing the device clock must not extend a license.
  const today = businessToday()

  return Math.ceil((expiryDay.getTime() - today.getTime()) / 86_400_000)
}

export const formatLicenseExpiryDate = (value) => {
  const date = parseLicenseExpiryDate(value)
  return date ? date.toLocaleDateString('en-IN') : ''
}
