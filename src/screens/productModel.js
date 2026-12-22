import {
  formatPackSizeWithUnit,
  stripUnitTypeFromPackSize,
} from '../dashboard/productDisplay.js'

export const filters = {
  searchStr: '',
  categoryId: '',
  subCategoryId: '',
  brandId: '',
  colourId: '',
  sizeId: '',
  taxId: '',
  status: '',
  page: 1,
}
export const controls = {
  allowWeighingScale: 'Allow Weighing Scale at Billing',
  allowDecimals: 'Allow Decimals',
  allowDiscount: 'Allow Discount',
  allowPriceOverride: 'Allow Price Override',
  kotRequired: 'KOT Required',
  kit: 'Kit',
}
export const emptyVariant = {
  packSize: '',
  eanCode: '',
  sizeId: '',
  colourId: '',
  basicCost: '',
  costPrice: '',
  mrp: '',
  salePrice: '',
  wholeSalePrice: '',
  priority: '1',
  status: 1,
  marginOn: 'MRP',
}
export const targets = {
  MRP: 'mrp',
  'Sale Price': 'salePrice',
  'WS Price': 'wholeSalePrice',
}
export const norm = (v) =>
  String(v ?? '')
    .trim()
    .toLowerCase()
export function margin(v) {
  const price = Number(v[targets[v.marginOn]])
  return price && Number(v.costPrice)
    ? (((price - v.costPrice) * 100) / price).toFixed(2)
    : '0.00'
}
export function priceChange(key, value, tax) {
  const rate = 1 + Number(tax) / 100
  const other = key === 'basicCost' ? 'costPrice' : 'basicCost'
  return {
    [key]: value,
    [other]:
      value === ''
        ? ''
        : (key === 'basicCost' ? value * rate : value / rate).toFixed(2),
  }
}
export function nextCode(preview, rows) {
  if (!preview) return ''
  const prefix = preview.slice(0, preview.lastIndexOf('-') + 1)
  for (let n = Number(preview.slice(prefix.length)); n > 0 && n <= 999; n++) {
    const code = prefix + String(n).padStart(3, '0')
    if (!rows.some((r) => r.variantCode === code)) return code
  }
  return ''
}
export function variantRows(data, unit) {
  return (data?.variants || []).map((v) => ({
    ...emptyVariant,
    ...v,
    variantId: v.id ?? v.variantId,
    packSize: stripUnitTypeFromPackSize(v.packSize, unit) || v.packSize,
    marginOn: v.marginOn || 'MRP',
  }))
}
export function productDetails(form, id, remove) {
  const name = /^(?=.*[A-Za-z])[A-Za-z0-9 ]+$/
  const productFullName = form.productFullName?.trim() || ''
  const productShortName = form.productShortName?.trim() || ''
  if (!form.productCode) throw Error('Generate a product code first.')
  if (
    !name.test(productShortName) ||
    !name.test(productFullName) ||
    productFullName.length < 3
  )
    throw Error(
      'Enter short and full names using letters, numbers and spaces. Full name needs at least 3 characters.'
    )
  if (!form.categoryId || !form.unitTypeId || !form.taxId)
    throw Error('Select category, unit type and GST.')
  if (!/^\d{2,8}$/.test(form.hsnCode))
    throw Error('HSN must have 2 to 8 digits.')
  return {
    productId: id || undefined,
    productCode: form.productCode,
    productShortName,
    productFullName,
    categoryId: Number(form.categoryId),
    subCategoryId: Number(form.subCategoryId) || null,
    brandId: Number(form.brandId) || null,
    unitTypeId: Number(form.unitTypeId),
    hsnCode: String(form.hsnCode),
    taxId: Number(form.taxId),
    status: Number(form.status),
    ...(id && remove ? { productImage: null } : {}),
  }
}
export function variantBody(v, unit, rows = [], index = -1) {
  if (!v.variantCode) throw Error('A generated variant code is required.')
  const packSize = String(v.packSize ?? '').trim()
  if (!/^(?=.*[A-Za-z0-9])[A-Za-z0-9. ]+$/.test(packSize))
    throw Error('Enter a pack size with letters, numbers, spaces or periods.')
  const eanCode = String(v.eanCode ?? '').trim() || null
  const body = {
    variantCode: v.variantCode,
    packSize: formatPackSizeWithUnit(packSize, unit),
    eanCode,
    sizeId: Number(v.sizeId) || null,
    colourId: Number(v.colourId) || null,
    status: Number(v.status),
    margin: margin(v),
    marginOn: v.marginOn,
    salonDuration: 0,
  }
  for (const [i, row] of rows.entries()) {
    if (i === index) continue
    if (
      norm(formatPackSizeWithUnit(row.packSize, unit)) === norm(body.packSize)
    )
      throw Error('This pack size already exists.')
    if (eanCode && norm(row.eanCode) === norm(eanCode))
      throw Error('This EAN code already exists.')
  }
  for (const key of [
    'basicCost',
    'costPrice',
    'mrp',
    'salePrice',
    'wholeSalePrice',
    'priority',
  ]) {
    if (!/^\d+(\.\d+)?$/.test(v[key]) || !Number.isFinite(Number(v[key])))
      throw Error(
        'Enter all costs, prices and priority as positive numbers or zero.'
      )
    body[key] = Number(v[key])
  }
  if (!Number.isInteger(body.priority))
    throw Error('Priority must be a whole number.')
  if (
    body.mrp < body.costPrice ||
    [body.salePrice, body.wholeSalePrice].some(
      (n) => n < body.costPrice || n > body.mrp
    )
  )
    throw Error('Sale and wholesale prices must be between cost price and MRP.')
  return { ...body, dineInPrice: body.salePrice, takeAwayPrice: body.salePrice }
}
export function sourceBody(value, rows, ids) {
  return {
    supplierIds: value.suppliers.map((s) => String(s.id)),
    variants: rows.map((v, i) => {
      const row = value.rows[v.variantId || v.variantCode] || {}
      const minStock = Number(row.minStock || 0),
        maxStock = Number(row.maxStock || 0),
        conversion = Number(row.conversion === '' ? 1 : row.conversion ?? 1)
      if (
        ![minStock, maxStock, conversion].every(Number.isFinite) ||
        minStock < 0 ||
        maxStock < 0 ||
        (maxStock > 0 && maxStock < minStock) ||
        conversion <= 0
      )
        throw Error(v.variantCode + ': Check minimum, maximum and conversion.')
      const id =
        v.variantId ||
        ids?.find((r) => r.variantCode === v.variantCode)?.variantId ||
        ids?.[i]?.variantId
      if (ids && !id)
        throw Error(
          'Variant IDs unavailable. Reopen the product to save purchase settings.'
        )
      return {
        variantId: String(id || ''),
        minStock,
        maxStock,
        purchaseUnit: row.purchaseUnit?.trim() || null,
        conversion,
      }
    }),
  }
}
