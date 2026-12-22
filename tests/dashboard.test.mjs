import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rememberScreen, takeScreen } from '../src/utils/resume.js'
import { dashboardDate } from '../src/utils/businessDate.js'
import { getCashRoundOff } from '../src/dashboard/paymentRounding.js'
import { buildPaymentCrossTab } from '../src/dashboard/paymentReport.js'

test('Resume once for the same user, within 12 hours only', (t) => {
  const data = new Map()
  const old = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'sessionStorage', old)
    else delete globalThis.sessionStorage
  })
  const user = { id: 123 }
  rememberScreen(user, '/day-close')
  assert.equal(takeScreen(user), '/day-close')
  assert.equal(takeScreen(user), '/dashboard')
  rememberScreen(user, '/customer')
  assert.equal(takeScreen({ id: 777 }), '/dashboard')
  assert.equal(takeScreen(user), '/dashboard')
  rememberScreen(user, '//example.com')
  assert.equal(takeScreen(user), '/dashboard')
  const now = Date.now()
  rememberScreen(user, '/billing')
  t.mock.method(Date, 'now', () => now + 13 * 3600000)
  assert.equal(takeScreen(user), '/dashboard')
})
test('Day close flags use store dates across year boundaries', () => {
  const today = new Date(2026, 0, 1)
  for (const value of [true, 'TRUE', 1, '1'])
    assert.deepEqual(dashboardDate(today, value), today)
  for (const value of [false, 'false', 0, '0', undefined])
    assert.deepEqual(dashboardDate(today, value), new Date(2025, 11, 31))
})
test('Cash rounding leaves non-cash totals unchanged', () => {
  assert.equal(getCashRoundOff(13.65, true), 0.35)
  assert.equal(getCashRoundOff(13.65, false), 0)
})
test('Collection summary groups payments by date and mode', () => {
  const pivot = buildPaymentCrossTab([
    { date: '01-01-2026', paymentMode: 'Cash', totalCollection: '25.50' },
    { date: '01-01-2026', paymentMode: 'Cash', totalCollection: 10 },
    { date: '01-01-2026', paymentMode: 'UPI', totalCollection: 20 },
  ])
  assert.equal(pivot.rows.length, 1)
  assert.equal(pivot.rows[0].paymentMode_0, 35.5)
  assert.equal(pivot.totals.rowTotal, 55.5)
})
