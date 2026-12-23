// Net amount each payment mode took on the original bill (getPrint payments);
// cash change handed back (tenderedChange 2) is deducted from its mode.
export const originalPaymentShares = (payments = []) => {
  const shares = new Map()
  payments.forEach((payment) => {
    const id = Number(payment?.paymentModeId)
    if (!id) return
    const share = shares.get(id) || {
      paymentModeId: id,
      paymentMode: payment.paymentMode || '',
      amount: 0,
    }
    share.amount +=
      (Number(payment.tenderedChange) === 2 ? -1 : 1) *
      Number(payment.amount || 0)
    shares.set(id, share)
  })
  return [...shares.values()].filter((share) => share.amount > 0)
}

// Split a refund total across the original modes in the same ratio, matching the
// backend: amounts in paise, the last mode takes the rounding remainder.
export const refundPaymentSplit = (shares, total) => {
  const paid = shares.reduce((sum, share) => sum + share.amount, 0)
  if (!paid) return []
  let left = Math.round(Number(total) * 100)
  return shares
    .map((share, index) => {
      const paise =
        index === shares.length - 1
          ? left
          : Math.round((Number(total) * 100 * share.amount) / paid)
      left -= paise
      return {
        paymentModeId: share.paymentModeId,
        paymentMode: share.paymentMode,
        amount: paise / 100,
      }
    })
    .filter((payment) => payment.amount > 0)
}
