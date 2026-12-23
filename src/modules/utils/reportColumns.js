const column = (key, label, width = 115) => ({ key, label, width });
const serial = [column('id', 'S.No', 55)];
const identity = [...serial, column('date', 'Date')];
const groups = [column('category', 'Category'), column('subCategory', 'Sub-Category', 145), column('brand', 'Brand')];
const product = [column('itemCode', 'Product Code', 150), column('variantCode', 'Variant Code', 170), column('itemName', 'Product Name', 195), column('variantName', 'Variant Name', 150)];
const sales = [column('gst', 'GST %', 75), column('qtySold', 'Qty Sold'), column('qtyRefund', 'Qty Refund'), column('taxAmount', 'Tax Amount'), column('netExcl', 'Net Sale (Excl.)', 155), column('netIncl', 'Net Sale (Incl.)', 155)];

export function reportColumns(kind, type, groupByTax = false, taxRates = []) {
  if (groupByTax) return [...identity, column('taxName', 'Tax Name'), column('taxPercent', 'Tax %'), column('taxAmount', 'Tax Amount'), column('netExcl', 'Net Sale (Excl.)', 155), column('netIncl', 'Net Sale (Incl.)', 155), column('salePercent', 'Sale %')];
  const detailed = type === 'detailed';
  if (kind === 'sales') return [...identity, ...(detailed ? product : []), ...groups, ...sales];
  if (kind === 'profit') return [...identity, ...(detailed ? product : groups), column('qtySold', 'Qty'), column('qtyRefund', 'Qty Refund'), column('costValue', 'Total CP Value', 150), column('salesValue', 'Sales Value', 150), column('discountAmount', 'Discount Amount', 150), column('netSales', 'Net Sales Amount', 160), column('netProfit', 'Net Profit Amount', 160), column('profitPercent', 'Profit %')];
  if (kind === 'customer') return [...identity, column('customerId', 'Customer ID'), column('customerName', 'Customer Name', 180), ...(detailed ? product : []), ...groups, column('gst', 'GST %'), column('qtyRecieved', 'Qty Sold'), column('qtyRefund', 'Qty Refund'), column('taxAmt', 'Tax Amount'), column('netExcl', 'Net Sale (Excl.)', 155), column('netIncl', 'Net Sale (Incl.)', 155)];
  if (kind === 'stock') return [...serial, ...(detailed ? product : []), ...groups, ...(detailed ? [column('packSize', 'Pack Size'), column('eanCode', 'EAN Code', 160), column('gst', 'GST %', 75), column('hsnCode', 'HSN Code')] : []), column('availableQty', 'Available Qty', 145)];
  if (kind === 'tax') return [...identity, ...(detailed ? [column('billNo', 'Bill No'), column('billAmount', 'Bill Amount', 140)] : []), ...taxRates.flatMap(rate => [column(`gst${rate}Sales`, `GST ${rate}% Sales`, 150), column(`salesTax${rate}`, `Tax ${rate}%`, 135)]), column('basicValue', 'Basic Value', 140), column('totalAmount', 'Total Amount', 150)];
  if (kind === 'salesman') return [...identity, column('salesmanCode', 'Salesman Code', 145), column('salesmanName', 'Salesman Name', 180), ...(type === 'sale' ? [...product, column('qty', 'Qty'), column('qtyRefund', 'Qty Refund'), column('salesValue', 'Sales Value'), column('discountAmount', 'Discount Amount', 145), column('amount', 'Net Sales')] : [column('commission', 'Commission %'), column('netSales', 'Net Sales'), column('commissionAmount', 'Commission Amount', 175)])];
  if (kind === 'payment') return [...serial, ...(type === 'crossTab' ? [] : [column('date', 'Date')]), column('paymentMode', 'Payment Mode', 170), column('totalCollection', 'Total Collection', 170)];
  if (kind === 'bills') return [...serial, column('billNo', 'Bill No'), column('billDate', 'Date'), column('billAmount', 'Bill Amount', 140), column('paymentSummary', 'Payments', 320), ...(type === 'hideSM' ? [] : [column('smCode', 'SM Code')])];
  if (kind === 'billwise') return [...identity, column('billNo', 'Bill No'), ...product, column('unitPrice', 'Unit Price'), column('qty', 'Qty'), column('qtyRefund', 'Qty Refund'), column('discountAmount', 'Discount Amount', 145), column('gst', 'GST %'), column('gstAmount', 'GST Amount'), column('paymentMode', 'Payment Mode', 170), column('totalAmount', 'Total Amount', 150)];
  if (kind === 'movement') return [...serial, ...(detailed ? [column('date', 'Date'), ...product] : groups), column('openingBalance', 'Opening Balance (OB)', 170),
    column('stockIn', 'Stock In'), column('freeQty', 'Free Qty (Stock In)', 160), column('purchase', 'Purchase (GRN)', 150), column('purchaseFree', 'Purchase Free', 140), column('purchaseReturn', 'Purchase Return', 150),
    column('stockOut', 'Stock Out'), column('stockAdjust', 'Stock Adjust (+/-)', 160),
    column('sales', 'Sales'), column('freeSales', 'Free Sales (Promotions)', 190), column('refund', 'Refund'), column('closingBalance', 'Closing Balance', 150)];
  if (kind === 'kot') return [...identity, column('userId', 'User', 170), ...(detailed ? [column('kotNo', 'KOT No'), column('itemSummary', 'Items', 350)] : [column('kotCount', 'KOT Count'), column('kotCancelled', 'Cancelled')])];
  return [...identity, ...(detailed ? [...product, column('eanNo', 'EAN Code', 160), column('hsnCode', 'HSN Code')] : []), ...groups,
    ...(kind === 'adjustment' ? [column('stockType', 'IN / OUT'), column('reason', 'Reason', 180)] : []),
    column('qty', 'Qty'), ...(kind === 'in' ? [column('freeQty', 'Free Qty')] : []), column('mrpValue', 'MRP Value', 145), column('cpValue', 'CP Value', 145), column('totalAmount', 'Sales Value / Total', 170)];
}
