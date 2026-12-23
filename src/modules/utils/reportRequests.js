import { businessToday } from '../../utils/serverClock.js';

export const reportConfig = {
  sales: { title: 'Sales Report', endpoint: 'api/getSalesReport', catalog: true, types: true },
  profit: { title: 'Profit Margin Report', endpoint: 'api/getProfitMarginReport', catalog: true, types: true },
  stock: { title: 'Stock Status Report', endpoint: 'api/getStockStatusReport', catalog: true, types: true },
  tax: { title: 'Tax Breakup Report', endpoint: 'api/getTaxBreakupReport', catalog: true, types: true },
  in: { title: 'Transfer In Report', endpoint: 'api/getTransferInReport', catalog: true, types: true },
  out: { title: 'Transfer Out Report', endpoint: 'api/getTransferOutReport', catalog: true, types: true },
  adjustment: { title: 'Stock Adjustment Report', endpoint: 'api/getStockAdjustmentReport', catalog: true, types: true },
  movement: { title: 'Stock Movement Report', endpoint: 'api/getStockMovementReport', catalog: true, types: true },
  customer: { title: 'Customer Sales Report', endpoint: 'api/getCustomerSalesReport', catalog: true, types: true },
  salesman: { title: 'Salesman Report', endpoint: 'api/getSalesmanReport', catalog: true, types: true },
  payment: { title: 'Payment-wise Collection Report', endpoint: 'api/getPaymentCollectionReport' },
  bills: { title: 'Bill Summary Report', endpoint: 'api/getBillSummaryReport' },
  billwise: { title: 'Billwise Sales Report', endpoint: 'api/getBillWiseSalesReport', catalog: true },
  kot: { title: 'KOT Report', endpoint: 'api/getKotReport', types: true },
};
export const formatReportDate = date => `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`;
export const parseReportDate = text => { const [day, month, year] = text.split('-').map(Number); return new Date(year, month - 1, day); };
export function initialReportFilters(kind) {
  const today = formatReportDate(businessToday());
  return { fromDate: today, toDate: today, asOnDate: today, reportType: kind === 'salesman' ? 'commission' : 'summary',
    itemCode: '', itemName: '', variantId: null, categoryId: null, subCategoryId: null, brandId: null, gstPercentage: null,
    quantityOperator: '', quantity: '', costBasis: 'transaction', customerId: null, salesmanId: null, paymentModeId: null,
    userId: null, billNo: '', stockType: '', groupByTax: false, crossTab: false, showSM: true };
}
export function reportPayload(kind, filters, page = 1, exportAll = false) {
  const p = { fromDate: filters.fromDate, toDate: filters.toDate, page, exportAll };
  if (reportConfig[kind].types) p.reportType = filters.reportType;
  if (reportConfig[kind].catalog) {
    p.itemCode = filters.itemCode.trim() || null; p.variantId = filters.variantId;
    // A code already identifies the product; stale auto-filled names must not hide it.
    p.itemName = p.itemCode ? null : filters.itemName.trim() || null;
  }
  if (['sales', 'profit', 'stock', 'in', 'out', 'adjustment', 'movement', 'tax'].includes(kind)) {
    p.categoryId = filters.categoryId; p.subCategoryId = filters.subCategoryId; p.brandId = filters.brandId;
  }
  if (['sales', 'profit', 'stock', 'tax'].includes(kind)) p.gstPercentage = filters.gstPercentage;
  if (kind === 'sales') p.groupByTax = filters.groupByTax;
  if (kind === 'profit') p.costBasis = filters.costBasis;
  if (kind === 'stock') {
    delete p.fromDate; delete p.toDate; p.asOnDate = filters.asOnDate;
    if (filters.quantityOperator) { p.quantityOperator = filters.quantityOperator; p.quantity = Number(filters.quantity); }
  }
  if (kind === 'adjustment') p.stockType = filters.stockType || null;
  if (kind === 'customer') p.customerId = filters.customerId;
  if (kind === 'salesman') p.salesmanId = filters.salesmanId;
  if (['payment', 'bills'].includes(kind)) { p.paymentModeId = filters.paymentModeId; p.userId = filters.userId; }
  if (kind === 'payment') p.crossTab = filters.crossTab;
  if (kind === 'kot') p.userId = filters.userId;
  if (kind === 'billwise') p.billNo = filters.billNo.trim() || null;
  return p;
}
export function reportSelection(variants, selected) {
  const chosen = variants.length === 1 ? variants[0] : variants.find(v => v.value === selected);
  const names = [...new Set(variants.map(v => v.productName).filter(Boolean))];
  return { value: chosen?.value ?? null, productName: chosen?.productName || (names.length === 1 ? names[0] : '') };
}
export function displayReportRows(rows) {
  return rows.map(row => ({ ...row,
    ...(row.payments ? { paymentSummary: row.payments.map(p => `${p.mode}: ${Number(p.amount).toFixed(2)}`).join('; ') } : {}),
    ...(row.items ? { itemSummary: row.items.map(item => `${item.name} x ${item.qty}`).join('; ') } : {}),
  }));
}

// Turn the API's one-row-per-payment-mode response into one row per date.
// Only modes present in the result are shown, ordered by the API's options.
export function buildPaymentCrossTab(rows = [], paymentModes = [], totalCollection) {
  const normalized = value => String(value ?? '').trim().toLowerCase();
  const observed = new Map();

  rows.forEach(row => {
    const label = String(row.paymentMode ?? 'Other');
    const id = row.paymentModeId ?? row.paymentModeID;
    const key = id != null ? `id:${id}` : `label:${normalized(label)}`;
    if (!observed.has(key)) observed.set(key, { key, label, id });
  });

  const orderedModes = [];
  paymentModes.forEach(option => {
    const match = [...observed.values()].find(mode =>
      (mode.id != null && String(mode.id) === String(option.value)) ||
      normalized(mode.label) === normalized(option.label)
    );
    if (match && !orderedModes.includes(match)) orderedModes.push(match);
  });
  observed.forEach(mode => { if (!orderedModes.includes(mode)) orderedModes.push(mode); });

  const columns = [
    { key: 'id', label: 'S.No', width: 55 },
    { key: 'date', label: 'Date', width: 145 },
    ...orderedModes.map((mode, index) => ({
      key: `paymentMode_${index}`,
      label: mode.label.toUpperCase(),
      width: 130,
      modeKey: mode.key,
    })),
    { key: 'rowTotal', label: 'Total', width: 145 },
  ];

  const columnByMode = new Map(orderedModes.map((mode, index) => [mode.key, `paymentMode_${index}`]));
  const dates = new Map();
  rows.forEach(row => {
    const label = String(row.paymentMode ?? 'Other');
    const id = row.paymentModeId ?? row.paymentModeID;
    const modeKey = id != null ? `id:${id}` : `label:${normalized(label)}`;
    const date = String(row.date ?? '');
    if (!dates.has(date)) {
      const emptyModeCells = Object.fromEntries(orderedModes.map((_, index) => [`paymentMode_${index}`, '-']));
      dates.set(date, { ...emptyModeCells, date, rowTotal: 0 });
    }
    const pivotRow = dates.get(date);
    const amount = Number(row.totalCollection) || 0;
    const columnKey = columnByMode.get(modeKey);
    if (columnKey) pivotRow[columnKey] = (Number(pivotRow[columnKey]) || 0) + amount;
    pivotRow.rowTotal += amount;
  });

  const pivotRows = [...dates.values()].map((row, index) => ({ ...row, id: index + 1 }));
  const calculatedTotal = pivotRows.reduce((sum, row) => sum + row.rowTotal, 0);
  const totals = {
    // Keep the summary row's amounts without repeating "Total" in two cells.
    date: '',
    rowTotal: Number.isFinite(Number(totalCollection)) ? Number(totalCollection) : calculatedTotal,
  };
  orderedModes.forEach((_, index) => {
    const key = `paymentMode_${index}`;
    totals[key] = pivotRows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0);
  });
  return { columns, rows: pivotRows, totals };
}

export function exportReportRows(rows, columns, totals = {}) {
  return [...displayReportRows(rows).map(row => Object.fromEntries(columns.map(c => [c.label, row[c.key] ?? '']))),
    Object.fromEntries(columns.map(c => [c.label, c.key === 'id' ? 'Total' : totals[c.key] ?? '']))];
}
