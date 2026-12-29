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
// Payment Summary works like the app: one amount per mode, Cash by default,
// and tapping another mode moves a single full payment or fills the balance.
export const isCashMode = cash
const num = (amounts, id) => Number.parseFloat(amounts[id]) || 0
const fixed = (n) => Number(Number(n || 0).toFixed(2))
const payable = (base, hasCash) => fixed(base + getCashRoundOff(base, hasCash))
const written = (mode, n) =>
  cash(mode) ? String(Math.round(n)) : fixed(n).toFixed(2)
export const defaultMode = (modes) => modes.find(cash) || modes[0]
export function defaultAmounts(base, modes) {
  const mode = defaultMode(modes)
  return mode ? { [modeId(mode)]: written(mode, base) } : {}
}
export function selectMode(amounts, selectedId, mode, base, modes) {
  const id = modeId(mode)
  const active = modes.filter((m) => num(amounts, modeId(m)) > 0)
  const next = { ...amounts }
  if (
    selectedId !== id &&
    active.length === 1 &&
    num(amounts, selectedId) >= payable(base, active.some(cash))
  ) {
    next[selectedId] = '0'
    next[id] = written(mode, base)
  } else if (!num(amounts, id)) {
    const others = modes.reduce((sum, m) => sum + num(amounts, modeId(m)), 0)
    const total = payable(base, cash(mode) || active.some(cash))
    next[id] = written(mode, Math.max(0, total - others))
  }
  return next
}
export function typeAmount(amounts, mode, text, base, modes) {
  if (cash(mode) && /[.,]/.test(text)) return amounts
  let value = text.replace(/[^0-9.]/g, '')
  if (value.split('.').length > 2) return amounts
  value = value.replace(/(\.\d\d).+/, '$1')
  const id = modeId(mode)
  // Only cash with change enabled may go over the balance.
  if (value && !(cash(mode) && Number(mode.allowChange) === 1)) {
    const others = modes.filter((m) => modeId(m) !== id)
    const paid = others.reduce((sum, m) => sum + num(amounts, modeId(m)), 0)
    const hasCash = cash(mode) || others.some((m) => cash(m) && num(amounts, modeId(m)) > 0)
    const max = Math.max(0, fixed(payable(base, hasCash) - paid))
    if (Number(value) > max) value = written(mode, max)
  }
  return { ...amounts, [id]: value }
}
export function summarize(amounts, base, modes) {
  const used = modes.filter((m) => num(amounts, modeId(m)) > 0)
  const round = getCashRoundOff(base, used.some(cash))
  const total = fixed(base + round)
  const paid = fixed(used.reduce((sum, m) => sum + num(amounts, modeId(m)), 0))
  const takesChange = (m) => cash(m) && Number(m.allowChange) === 1
  const change = used.some(takesChange) ? Math.max(0, fixed(paid - total)) : 0
  return {
    total,
    round,
    paid,
    change,
    due: Math.max(0, fixed(total - paid)),
    over: fixed(paid - total - change) > 0,
    used,
    payments: used.map((m) => ({
      paymentModeId: modeId(m),
      amount: num(amounts, modeId(m)),
      cashChange: takesChange(m) ? change : 0,
    })),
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
