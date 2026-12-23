const fields = {
  'Product Name': 'productFullName',
  'Product Code': 'productCode',
  'Variant Code': 'variantCode',
  'EAN Code': 'eanCode',
  Size: 'size',
  Color: 'colour',
  Colour: 'colour',
  'Pack Size': 'packSize',
  Qty: 'qty',
  MRP: 'mrp',
  'Sale Price': 'salePrice',
  'Disc %': 'discountPercentage',
  Discount: 'discountAmount',
  'Tax %': 'gstPercentage',
  'Tax Amount': 'gstAmount',
  Amount: 'lineTotal',
  'HSN Code': 'hsnCode',
  'SM Code': 'salesmanCode',
}
export function billColumns(config) {
  const columns = { serial: 'S.No' }
  for (const c of Array.isArray(config) ? config : []) {
    const key = Object.hasOwn(fields, c.colName) && fields[c.colName]
    if (key && Number(c.appStatus) === 1) columns[key] = c.colName
  }
  return Object.keys(columns).length > 1
    ? columns
    : {
        productFullName: 'Product',
        variantCode: 'Variant',
        qty: 'Quantity',
        salePrice: 'Price',
        discountAmount: 'Discount',
      }
}
export function displayLine(row, index) {
  return {
    ...row,
    serial: index + 1,
    colour: row.colour ?? row.color,
    lineTotal: (
      Number(row.qty) * row.salePrice -
      Number(row.discountAmount || 0)
    ).toFixed(2),
  }
}
export const actions = {
  'Qty Override': 'qty',
  'Price Override': 'price',
  'Void/Delete': 'void',
  'Clear Items': 'clear',
  Discount: 'discount',
  'Suspend/Hold': 'hold',
  ReCall: 'recall',
  Reprint: 'reprint',
  Refund: 'refund',
  'Overing/Cancel': 'cancel',
}
export function shortcut(e, mappings) {
  if (
    e.defaultPrevented ||
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.altKey
  )
    return
  const key = e.key === 'Escape' ? 'ESC' : e.key
  if (
    !/^F([1-9]|1[012])$/.test(key) &&
    (key !== 'ESC' ||
      e.target?.closest?.('input,select,textarea,[contenteditable]'))
  )
    return
  const matches = mappings.filter((m) => m.shortKey === key)
  if (matches.length === 0 && key === 'F2') return 'help'
  if (matches.length === 1 && Object.hasOwn(actions, matches[0].keyName))
    return actions[matches[0].keyName]
}
