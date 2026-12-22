export const isCashPaymentMode = (mode) =>
  String(mode?.paymentMode || '')
    .trim()
    .toLowerCase()
    .includes('cash')

export const getCashRoundOff = (baseTotal, hasCashPayment) => {
  if (!hasCashPayment) return 0

  const total = Number(baseTotal)
  return Number.isFinite(total)
    ? Number((Math.round(total) - total).toFixed(2))
    : 0
}
