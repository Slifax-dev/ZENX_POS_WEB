// Refund lines are kept on the server (bill mode 4, apart from the sale cart) and priced as the
// customer paid on the original bill. The refund screen shows them exactly as returned, and saves
// with the server's totals, so the app and the server always agree.
export const REFUND_BILL_MODE = 4

const amount = (value) => Number(value) || 0

export const refundRowsFromTemp = (items) =>
  (Array.isArray(items) ? items : []).map((row, index) => {
    const qty = amount(row.qty)
    const unitPrice = amount(row.priceOverride ?? row.salePrice)
    const discount = amount(row.discountAmount)
    return {
      id: index + 1,
      productId: row.productId,
      variantId: row.variantId,
      voidFlag: 0,
      allowDecimals: Number(row.allowDecimals ?? 0),
      allowWeighingScale: 0,
      'Product Name': row.productFullName,
      'Product Code': row.productCode,
      'EAN Code': row.eanCode,
      Size: '',
      Color: '',
      'Pack Size': row.packSize,
      Qty: String(qty),
      MRP: String(amount(row.mrp)),
      'Sale Price': String(unitPrice),
      'Disc %': String(amount(row.discountPercentage)),
      Discount: discount.toFixed(2),
      'Tax %': String(amount(row.gstPercentage)),
      'Tax Amount': amount(row.gstAmount).toFixed(2),
      Amount: (qty * unitPrice - discount).toFixed(2),
      'HSN Code': row.hsnCode || '',
      'SM Code': '',
      freeQty: 0,
      freeProductName: '',
      freeVariantName: '',
      freeVariantMrp: 0,
      freeVariantSalePrice: 0,
    }
  })

export const emptyRefundSummary = {
  totalItems: 0,
  totalQty: 0,
  subTotal: 0,
  totalDiscount: 0,
  totalGst: 0,
  total: 0,
}

export const refundSummaryFromTemp = (data) => ({
  totalItems: amount(data?.totalItems),
  totalQty: amount(data?.totalQty),
  subTotal: amount(data?.subTotal),
  totalDiscount: amount(data?.totalDiscount),
  totalGst: amount(data?.totalGst),
  total: amount(data?.total),
})

/** Body for saveRefundBill: exactly the server's totals for the refund lines. */
export const refundSaveBody = (summary, billInfo, paymentModes) => ({
  customerId: billInfo?.customerId || '',
  subTotal: Number(summary.subTotal.toFixed(3)),
  discount: Number(summary.totalDiscount.toFixed(3)),
  gst: Number(summary.totalGst.toFixed(3)),
  roundOffValue: 0,
  additionalCharges: 0,
  total: Number(summary.total.toFixed(3)),
  billDate: String(billInfo.billDate).trim(),
  billNumber: Number(billInfo.billNumber),
  paymentModes,
})
