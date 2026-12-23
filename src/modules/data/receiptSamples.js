import {
  retailBill,
  textileBill,
  textileGstBill,
  retailGstBill,
  duplicateBill,
  retailBillNoTax,
  billQrRetail,
  billQrGst,
  billQrNoTax,
  billQrPlain,
} from './receiptData';

export const RECEIPT_SAMPLES = [
  {
    key: 'retailBill',
    label: 'Retail',
    data: retailBill,
  },
  {
    key: 'textileBill',
    label: 'Textile',
    data: textileBill,
  },
  {
    key: 'retailGstBill',
    label: 'Retail + GST',
    data: retailGstBill,
  },
  {
    key: 'textileGstBill',
    label: 'Textile + GST',
    data: textileGstBill,
  },
  {
    key: 'duplicateBill',
    label: 'Duplicate',
    data: duplicateBill,
  },
  {
    key: 'retailBillNoTax',
    label: 'Retail without Tax',
    data: retailBillNoTax,
  },
  {
    key: 'billQrRetail',
    label: '3" Retail Bill',
    data: billQrRetail,
  },
  {
    key: 'billQrPlain',
    label: '3" Thermal Bill',
    data: billQrPlain,
  },
  {
    key: 'billQrGst',
    label: '3" Bill with QR',
    data: billQrGst,
  },
  {
    key: 'billQrNoTax',
    label: '3" Bill without Tax',
    data: billQrNoTax,
  },

  // A5 formats
  {
    key: 'a5Grocery',
    label: 'A5 Grocery',
    type: 'grocery',
  },
  {
    key: 'a5Clothes',
    label: 'A5 Clothes',
    type: 'clothes',
  },
];

export const BILL_FORMATS = [
  {
    id: 'BF003',
    title: '3" Retail Bill',
    size: '8 x 20 cm',
    sampleKey: 'billQrRetail',
  },
  {
    id: 'BF008',
    title: '3" Thermal Bill',
    size: '8 x 20 cm',
    sampleKey: 'billQrPlain',
  },
  {
    id: 'BF011',
    title: '3" Bill without Tax',
    size: '8 x 20 cm',
    sampleKey: 'billQrNoTax',
  },
  // {
  //   id: 'BF010',
  //   title: '3" Bill with QR',
  //   size: '8 x 20 cm',
  //   sampleKey: 'billQrGst',
  // },
  {
    id: 'BF001',
    title: 'A4 Retail Bill\nfor Textile Business',
    size: '21 x 29.7 cm',
    sampleKey: 'retailBill',
  },
  {
    id: 'BF002',
    title: 'A4 Retail Bill',
    size: '21 x 29.7 cm',
    sampleKey: 'textileBill',
  },
  {
    id: 'BF006',
    title: 'A4 GST Bill',
    size: '21 x 29.7 cm',
    sampleKey: 'retailGstBill',
  },
  {
    id: 'BF007',
    title: 'A4 GST Bill\nfor Textile Business',
    size: '21 x 29.7 cm',
    sampleKey: 'textileGstBill',
  },
  // {
  //   id: 'BF009',
  //   title: 'A4 Duplicate Bill',
  //   size: '21 x 29.7 cm',
  //   sampleKey: 'duplicateBill',
  // },
  {
    id: 'BF004',
    title: 'A5 Retail Bill',
    size: '14.8 x 21 cm',
    sampleKey: 'a5Grocery',
  },
  {
    id: 'BF005',
    title: 'A5 Retail Bill\nfor Textile Business',
    size: '14.8 x 21 cm',
    sampleKey: 'a5Clothes',
  },
];

/**
 * Maps every BILL_FORMAT id → how the receipt should be rendered.
 * Used by BillingScreen to pick the right component + props.
 */
export const BILL_FORMAT_MAP = {
  BF001: {
    component: 'Receipt',
    type: 'retail',
    gstMode: 'none',
    layout: 'A4',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: null, // uses old retail fallback
  },
  BF002: {
    component: 'Receipt',
    type: 'textile',
    gstMode: 'none',
    layout: 'A4',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: null, // textile normal
  },
  BF003: {
    component: 'Receipt',
    type: 'retail',
    gstMode: 'summary',
    layout: '3inch',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: 'plainRetail', // 👈 3" Retail Bill
  },
  BF004: {
    component: 'A5Invoice',
    type: 'grocery',
    gstMode: 'none',
    layout: 'A5',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: null,
  },
  BF005: {
    component: 'A5Invoice',
    type: 'clothes',
    gstMode: 'none',
    layout: 'A5',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: null,
  },
  BF006: {
    component: 'Receipt',
    type: 'retail',
    gstMode: 'summary',
    layout: 'A4',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: null, // old retail fallback + GST summary
  },
  BF007: {
    component: 'Receipt',
    type: 'textile',
    gstMode: 'itemBreakup',
    layout: 'A4',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: null, // textile GST item-breakup
  },
  BF008: {
    component: 'Receipt',
    type: 'retail',
    gstMode: 'summary',
    layout: '3inch',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: 'retailGst', // 👈 3" Thermal Bill
  },
  BF009: {
    component: 'Receipt',
    type: 'retail',
    gstMode: 'none',
    layout: 'A4',
    copyType: 'DUPLICATE',
    showQr: false,
    variant: null,
  },
  // BF010: {
  //   component: 'Receipt',
  //   type: 'retail',
  //   gstMode: 'summary',
  //   layout: '3inch',
  //   copyType: 'ORIGINAL',
  //   showQr: true,
  //   variant: 'retailQr', // 👈 3" Bill with QR
  // },
  BF011: {
    component: 'Receipt',
    type: 'retail',
    gstMode: 'none',
    layout: '3inch',
    copyType: 'ORIGINAL',
    showQr: false,
    variant: 'retailNoTax', // 👈 3" Bill without Tax
  },
};
/**
 * Safe lookup — falls back to the default 3-inch retail format.
 */
export const resolveBillFormat = billFormatID =>
  BILL_FORMAT_MAP[billFormatID] || BILL_FORMAT_MAP.BF003;
