export function discountDraft(row = {}) {
  const date = (value) =>
    /^(\d{2})-(\d{2})-(\d{4})$/.test(value)
      ? value.split('-').reverse().join('-')
      : value || ''
  return {
    ...row,
    fromDate: date(row.fromDate),
    toDate: date(row.toDate),
    status: Number(row.status ?? 1),
    discounts: row.discounts?.length
      ? row.discounts.map((x) => ({ ...x }))
      : [{}],
  }
}
export function selectedProduct(p) {
  const {
    productId,
    variantId,
    productFullName,
    packSize,
    productCode,
    mrp,
    salePrice,
  } = p
  return {
    productId,
    variantId,
    productFullName,
    packSize,
    productCode,
    mrp,
    salePrice,
  }
}
export async function existingDiscounts(post, url, { productId, variantId }) {
  try {
    const response = await post(url, {
      productId: Number(productId),
      variantId: Number(variantId),
    })
    if (!response?.success || !Array.isArray(response.data))
      throw Error(response?.message || 'Could not check existing discounts')
    return response.data.filter(
      (row) =>
        row.id &&
        String(row.productId) === String(productId) &&
        String(row.variantId) === String(variantId)
    )
  } catch (e) {
    if (
      e.response?.status === 404 &&
      /no (item|purchase) wise discount found/i.test(
        e.response.data?.errors || e.response.data?.message || ''
      )
    )
      return []
    throw e
  }
}
export function offerText(row) {
  return [
    row.freeQty > 0 && row.freeQty + ' × ' + row.freeProductFullName,
    row.discountPercentage > 0 && row.discountPercentage + '%',
    row.discountValue > 0 && '₹' + row.discountValue,
  ]
    .filter(Boolean)
    .join(' + ')
}
export function duplicateProduct(rows) {
  const keys = rows
    .filter((r) => r.productId)
    .map((r) => r.productId + '-' + r.variantId)
  return keys.length !== new Set(keys).size
}
