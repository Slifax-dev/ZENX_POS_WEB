// Same mapping the app uses (BillingScreen mapPrintDataToReceipt), so the web
// prints the bill with the app's own format components.
import { formatPackSizeWithUnit } from '../modules/utils/productDisplay'
import resolveImageUri from '../modules/utils/resolveImageUri'

const num = (value) => Number(value || 0)
const text = (...values) =>
  values.map((v) => String(v ?? '').trim()).find(Boolean) || ''
const salePrice = (item) =>
  num(item.priceOverride) || num(item.salePrice) || num(item.sale_price)

export function toAppBill({ data, format, number, date, label, business, settings }) {
  const { items = [], taxBreakup = [], payments = [], billDetails: d = {}, customerDetails: c } = data
  const customer = {
    name: text(c?.customerName),
    phone: text(c?.mobile, c?.customerMobile),
    taxNo: text(c?.gst, c?.customerGst, c?.gstNo),
  }
  // Saved bills list change handed back as its own row (tenderedChange 2);
  // the just-saved local bill carries it as cashChange on the cash payment.
  const returned = (p) => Number(p.tenderedChange) === 2
  const paid = (mode) =>
    payments
      .filter((p) => !returned(p) && p.paymentMode?.toLowerCase() === mode)
      .reduce((sum, p) => sum + num(p.amount), 0)
  const change =
    payments.filter(returned).reduce((sum, p) => sum + num(p.amount), 0) ||
    Math.max(0, ...payments.map((p) => num(p.cashChange)))
  const gst = taxBreakup.map((row) => {
    const amount = num(row.gstAmount), percent = num(row.taxPercentage)
    return {
      hsn: row.hsnCode || '', taxPercent: percent, taxable: num(row.taxableAmount),
      sgstPercent: percent / 2, cgstPercent: percent / 2,
      sgst: amount / 2, cgst: amount / 2, taxValue: amount, totalGst: amount,
    }
  })
  const copyType = /refund/i.test(label) ? 'REFUND'
    : /cancel/i.test(label) ? 'CANCELLED'
    : /duplicate/i.test(label) ? 'DUPLICATE'
    : format.copyType
  return {
    type: format.type,
    gstMode: format.gstMode === 'summary' && taxBreakup.length ? 'summary' : format.gstMode,
    copyType,
    layout: format.layout,
    component: format.component,
    variant: format.variant || null,
    salesmanCode: d.salesmanCode || '',
    salesmanName: d.salesmanName || '',
    cashierName: d.userName || '',
    billMode: Number(d.billMode ?? 1),
    narration: d.narration || '',
    billPrefix: text(settings.billPrefix),
    billCaption: text(settings.billCaption),
    showLogo: num(settings.companyLogoOnBills) === 1,
    store: {
      logo: resolveImageUri(business.logo || ''),
      name: business.name || '',
      contact: business.mobile || '',
      gstNo: business.gstNo || '',
      address1: business.address || '',
      address2: '',
    },
    billNo: d.billNumber || number || '',
    date: d.billDate || date || '',
    time: '',
    customer: Object.values(customer).some(Boolean) ? customer : null,
    items: items.map((item, index) => {
      const rate = salePrice(item), qty = num(item.qty), discount = num(item.discountAmount)
      const name = item.productFullName || item.productShortName || ''
      const pack = formatPackSizeWithUnit(item.packSize, item.unitTypeName || item.unitType || item.unit_type_name)
      const gstAmount = num(item.gstAmount), percent = num(item.gstPercentage)
      return {
        id: item.id || index + 1,
        name: pack ? `${name} (${pack})` : name,
        hsn: item.hsnCode || '',
        mrp: num(item.mrp),
        rate,
        discount,
        discountPercentage: num(item.discountPercentage),
        qty,
        amount: qty * rate - discount,
        size: item.sizeName || item.size || '',
        colour: item.colourName || item.colour || item.color || '',
        gstPercent: percent,
        cgstPercent: percent / 2,
        cgstValue: gstAmount / 2,
        sgstPercent: percent / 2,
        sgstValue: gstAmount / 2,
        gstValue: gstAmount,
        isFreeItem: rate === 0 && discount === 0 && qty > 0,
        salesmanCode: item.salesmanCode || '',
        salesmanName: item.salesmanName || '',
        unitType: item.unitType || '',
        unitTypeId: item.unitTypeId ?? '',
      }
    }),
    totals: {
      totalItems: items.length,
      totalQty: items.reduce((sum, item) => sum + num(item.qty), 0),
      subtotal: num(d.subTotal),
      discount: num(d.discountAmount) || items.reduce((sum, item) => sum + num(item.discountAmount), 0),
      roundOff: num(d.roundOff),
      additionalCharge: num(d.otherCharges),
      grandTotal: num(d.netAmount),
      subtotalAfterDiscount: num(d.subTotalAfterDiscount),
      gstAmount: num(d.gstAmount),
      exclusiveNetAmount: num(d.exclusiveNetAmount),
    },
    payment: { cash: paid('cash'), upi: paid('upi'), card: paid('card'), change },
    gst: gst.length ? gst : null,
    amountSaved: num(d.amountSaved) || null,
    showQr: num(settings.qrCodeInBill) === 1 || format.showQr === true,
    barcode: String(d.billNumber || number || ''),
    footerText: (Array.isArray(settings.descriptions) ? settings.descriptions : [])
      .map((v) => text(typeof v === 'string' ? v : v?.description))
      .filter(Boolean),
  }
}
