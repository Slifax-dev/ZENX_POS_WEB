import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import {HelperModule} from '../browser'
import { businessToday } from '../../utils/serverClock';

// Backend: zenx-pos-backend/routes/purchase/router.ts
export const PURCHASE = {
  dashboard: 'api/purchase/dashboard',
  states: 'api/purchase/states',
  suppliers: 'api/purchase/suppliers',
  supplierOptions: 'api/purchase/suppliers/options',
  supplier: id => `api/purchase/suppliers/${id}`,
  supplierReferences: id => `api/purchase/suppliers/${id}/references`,
  products: 'api/purchase/products',
  productSettings: 'api/purchase/product-settings',
  productSourcingList: 'api/purchase/product-sourcing',
  productSourcing: id => `api/purchase/product-sourcing/${id}`,
  supplierInsights: 'api/purchase/suppliers/insights',
  autoPoSuggest: 'api/purchase/auto-po/suggest',
  autoPoCreate: 'api/purchase/auto-po/create',
  orders: 'api/purchase/orders',
  order: id => `api/purchase/orders/${id}`,
  orderAction: (id, action) => `api/purchase/orders/${id}/${action}`,
  grns: 'api/purchase/grns',
  grn: id => `api/purchase/grns/${id}`,
  grnAction: (id, action) => `api/purchase/grns/${id}/${action}`,
  invoices: 'api/purchase/invoices',
  invoice: id => `api/purchase/invoices/${id}`,
  invoiceAction: (id, action) => `api/purchase/invoices/${id}/${action}`,
  returns: 'api/purchase/returns',
  return: id => `api/purchase/returns/${id}`,
  returnAction: (id, action) => `api/purchase/returns/${id}/${action}`,
  notes: 'api/purchase/notes',
  debitNote: id => `api/purchase/debit-notes/${id}`,
  debitNoteAction: (id, action) => `api/purchase/debit-notes/${id}/${action}`,
  creditNotes: 'api/purchase/credit-notes',
  creditNote: id => `api/purchase/credit-notes/${id}`,
  creditNoteAction: (id, action) => `api/purchase/credit-notes/${id}/${action}`,
  openItems: id => `api/purchase/suppliers/${id}/open-items`,
  supplierImportTemplate: 'api/purchase/suppliers/import/template',
  supplierImportPreview: 'api/purchase/suppliers/import/preview',
  supplierImport: 'api/purchase/suppliers/import',
  outstanding: 'api/purchase/outstanding',
  analytics: 'api/purchase/analytics',
  reports: 'api/purchase/reports',
  report: key => `api/purchase/reports/${key}`,
  ledger: id => `api/purchase/suppliers/${id}/ledger`,
  payments: 'api/purchase/payments',
  payment: id => `api/purchase/payments/${id}`,
  paymentAction: (id, action) => `api/purchase/payments/${id}/${action}`,
  // RiskEdge Invoice Vision (zenx-pos-backend/routes/riskedge/router.ts)
  invoiceVisionLaunch: 'api/integrations/riskedge/launch',
  invoiceVisionRequest: 'api/integrations/riskedge/request',
  imports: 'api/purchase/imports',
  invoiceVisionTopup: 'api/purchase/invoice-vision/topup',
  invoiceVisionVerify: 'api/purchase/invoice-vision/verify',
  invoiceVisionWallet: 'api/purchase/invoice-vision/wallet',
  import: id => `api/purchase/imports/${id}`,
  importAction: (id, action) => `api/purchase/imports/${id}/${action}`,
};

// get() resolves to the `data` of the response; post() to the whole body ({ message, data }).
export function usePurchaseApi() {
  const { getMethod, postMethod } = HelperModule();
  return useMemo(() => ({
    get: async (url, params) => (await getMethod(url, params))?.data,
    post: (url, body) => postMethod(url, body ?? {}),
  }), [getMethod, postMethod]);
}

export const useIsAdmin = () => useSelector(state => state.auth.user?.isAdmin === 1);
// Store name and address for printed documents.
export const useStore = () => {
  const user = useSelector(state => state.auth.user);
  const address = String(user?.address || '').trim().replace(/[.,\s]+$/, '');
  const city = String(user?.city || '').trim();
  return { name: user?.businessName || '', address: city && !address.toLowerCase().includes(city.toLowerCase()) ? [address, city].filter(Boolean).join(', ') : address };
};

export const errorText = (error, fallback = 'Something went wrong. Try again.') => {
  const data = error?.response?.data;
  const text = data?.errors || data?.message;
  return typeof text === 'string' && text ? text : fallback;
};

export const money = value => {
  const number = Number(value || 0);
  return `${number < 0 ? '−' : ''}₹${Math.abs(number).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
export const qty = value => {
  const number = Number(value || 0);
  return Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
};
export const toNumber = value => {
  const number = Number(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(number) ? number : 0;
};
export const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const pad = value => String(value).padStart(2, '0');
// Dates travel as DD-MM-YYYY on the store's calendar (server clock, store zone).
export const todayText = () => {
  const today = businessToday();
  return `${pad(today.getDate())}-${pad(today.getMonth() + 1)}-${today.getFullYear()}`;
};
export const dateFromText = text => {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(text || ''));
  return match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])) : businessToday();
};
export const textFromDate = date => `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
export const daysBefore = (count) => {
  const date = businessToday();
  date.setDate(date.getDate() - count);
  return textFromDate(date);
};

// Live line values while editing (the server recalculates and stores its own).
export function lineValue({ qty: q, rate, discountPercent, discountAmount, taxPercent }) {
  const gross = round2(toNumber(q) * toNumber(rate));
  const percent = Math.min(Math.max(toNumber(discountPercent), 0), 100);
  const discount = percent > 0 ? round2(gross * percent / 100) : round2(Math.min(Math.max(toNumber(discountAmount), 0), gross));
  const taxable = round2(gross - discount);
  const tax = round2(taxable * toNumber(taxPercent) / 100);
  return { gross, discount, taxable, tax, total: round2(taxable + tax) };
}
// Basic Cost is the purchase rate before GST; Cost Price = Basic Cost + GST, as in the product master.
export const round3 = value => Math.round((Number(value) + Number.EPSILON) * 1000) / 1000;
export const costPriceOf = (basicCost, taxPercent) => round2(toNumber(basicCost) * (100 + toNumber(taxPercent)) / 100);
export const basicCostOf = (costPrice, taxPercent) => round3(toNumber(costPrice) * 100 / (100 + toNumber(taxPercent)));
const caseOf = line => (toNumber(line.caseQty) > 0 ? toNumber(line.caseQty) : 1);
// Purchase UOM quantity (boxes, bags) for a base quantity.
export const unitsOf = (baseQty, caseQty) => qty(round3(toNumber(baseQty) / (toNumber(caseQty) > 0 ? toNumber(caseQty) : 1)));

// One edit to a purchase line, keeping its linked fields in step:
// Basic Cost <-> Cost Price, and Purchase UOM Qty x Case Qty <-> Qty (qtyKey is the line's
// base quantity field: 'qty' on a PO, 'receivedQty' on a GRN).
export function editLine(line, field, value, qtyKey = 'qty') {
  const next = { ...line, [field]: value };
  if (field === 'rate') next.cost = value === '' ? '' : String(costPriceOf(value, line.taxPercent));
  else if (field === 'cost') next.rate = value === '' ? '' : String(basicCostOf(value, line.taxPercent));
  else if (field === 'units') next[qtyKey] = value === '' ? '' : String(round3(toNumber(value) * caseOf(line)));
  else if (field === qtyKey) next.units = value === '' ? '' : unitsOf(value, line.caseQty);
  else if (field === 'caseQty' && toNumber(value) > 0) next[qtyKey] = String(round3(toNumber(line.units) * toNumber(value)));
  return next;
}
// Editable fields every purchase line keeps as text: Cost Price and the Purchase UOM quantity.
export const lineExtras = (line, qtyValue) => ({
  cost: String(costPriceOf(line.rate, line.taxPercent)),
  purchaseUnit: line.purchaseUnit || '',
  caseQty: String(toNumber(line.caseQty) > 0 ? toNumber(line.caseQty) : 1),
  units: unitsOf(qtyValue, line.caseQty),
});

export function sumValues(lines) {
  const taxable = round2(lines.reduce((sum, line) => sum + line.taxable, 0));
  const tax = round2(lines.reduce((sum, line) => sum + line.tax, 0));
  const exact = round2(taxable + tax);
  return { taxable, tax, roundOff: round2(Math.round(exact) - exact), net: Math.round(exact) };
}

export const STATUS = {
  draft: { label: 'Draft', color: 'var(--text-color)', background: 'var(--module-field)' },
  pending_approval: { label: 'Pending approval', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' },
  approved: { label: 'Approved', color: 'var(--module-link)', background: 'var(--module-selected)' },
  partially_received: { label: 'Partially received', color: 'var(--module-link)', background: 'var(--module-selected)' },
  received: { label: 'Fully received', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  closed: { label: 'Short closed', color: 'var(--text-color)', background: 'var(--module-field)' },
  cancelled: { label: 'Cancelled', color: 'var(--module-danger)', background: 'var(--module-error-bg)' },
  posted: { label: 'Posted', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  pending_invoice: { label: 'Pending invoice', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' },
  partially_invoiced: { label: 'Part invoiced', color: 'var(--module-link)', background: 'var(--module-selected)' },
  invoiced: { label: 'Invoiced', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  unpaid: { label: 'Unpaid', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' },
  partially_paid: { label: 'Partially paid', color: 'var(--module-link)', background: 'var(--module-selected)' },
  paid: { label: 'Paid', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  pending_debit_note: { label: 'Pending debit note', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' },
  completed: { label: 'Completed', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  sent: { label: 'Sent', color: 'var(--module-link)', background: 'var(--module-selected)' },
  acknowledged: { label: 'Acknowledged', color: 'var(--module-link)', background: 'var(--module-selected)' },
  settled: { label: 'Settled', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  active: { label: 'Active', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  cheque_pending: { label: 'Cheque pending', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' },
  cleared: { label: 'Cheque cleared', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  bounced: { label: 'Cheque bounced', color: 'var(--module-danger)', background: 'var(--module-error-bg)' },
  inactive: { label: 'Inactive', color: 'var(--module-danger)', background: 'var(--module-error-bg)' },
};

export const RETURN_REASONS = [
  { value: 'damaged', label: 'Damaged' }, { value: 'expired', label: 'Expired' }, { value: 'excess', label: 'Excess' },
  { value: 'wrong_item', label: 'Wrong item' }, { value: 'other', label: 'Other' },
];
export const CREDIT_REASONS = [
  { value: 'shortage', label: 'Shortage' }, { value: 'rate_difference', label: 'Rate difference' }, { value: 'discount', label: 'Discount' },
  { value: 'return', label: 'Goods returned' }, { value: 'other', label: 'Other' },
];
export const reasonLabel = (list, value) => list.find(item => item.value === value)?.label || String(value || '').replace(/_/g, ' ');

export const PAYMENT_MODES = [
  { value: 'cash', label: 'Cash' }, { value: 'bank', label: 'Bank transfer' }, { value: 'upi', label: 'UPI' },
  { value: 'cheque', label: 'Cheque' }, { value: 'other', label: 'Other' },
];

// Supplier balance: positive = you owe them, negative = you paid in advance.
export const balanceText = value => (Number(value) < 0 ? `${money(-value)} advance` : money(value));
