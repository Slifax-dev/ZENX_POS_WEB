import { getCashRoundOff, isCashPaymentMode } from './paymentRounding.js'
export const modeId = (m) => Number(m?.paymentModeId ?? m?.id)
const cash = (m) =>
  isCashPaymentMode(m) &&
  !String(m.paymentMode).toLowerCase().includes('cashfree')
export function quote(base, primary, parts, tender) {
  const modes = [primary, ...parts.map((p) => p.mode)]
  const round = getCashRoundOff(base, modes.some(cash))
  const total = Number((base + round).toFixed(2))
  const cents = (n) => Math.round(Number(n) * 100)
  const due = cents(total) - parts.reduce((sum, p) => sum + cents(p.amount), 0)
  const paid = tender === '' ? due : cents(tender)
  const change = paid - due
  const payments = [
    {
      paymentModeId: modeId(primary),
      amount: paid / 100,
      cashChange: Math.max(0, change) / 100,
    },
    ...parts.map((p) => ({
      paymentModeId: modeId(p.mode),
      amount: cents(p.amount) / 100,
      cashChange: 0,
    })),
  ]
  let error = ''
  if (!modes.every(modeId) || new Set(modes.map(modeId)).size !== modes.length)
    error = 'Choose a different mode for each payment'
  else if (!(due > 0) || parts.some((p) => !(cents(p.amount) > 0)))
    error = 'Leave a positive balance for the main payment'
  else if (!Number.isSafeInteger(paid) || change < 0) error = 'Payment is short'
  else if (change > 0 && (!cash(primary) || Number(primary.allowChange) !== 1))
    error = 'Change requires a cash mode with change enabled'
  return {
    total,
    round,
    due: due / 100,
    change: Math.max(0, change) / 100,
    payments,
    error,
  }
}
export function discountBody(text, max) {
  if (!text?.trim()) return
  const percent = text.trim().endsWith('%')
  const value = Number(percent ? text.trim().slice(0, -1) : text)
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > (percent ? 100 : max) ||
    text.trim() === '%'
  )
    throw Error('Invalid discount')
  return {
    discountPercentage: percent ? value : '',
    discountValue: percent ? '' : value,
  }
}
