import { Text, View, StyleSheet } from '../native';
import {  rMS  } from '../browser'

export default function ReportCells({ columns, row = {}, header = false, total = false }) {
  return <View dataSet={header || total ? { reportRow: header ? "header" : "total" } : undefined} style={[styles.row, header && styles.header, total && styles.total]}>
    {columns.map(column => <Text key={column.key} numberOfLines={header ? 2 : 1} style={[styles.cell, { width: column.renderWidth ?? rMS(column.width), textAlign: getTextAlignment(column.key) }, (header || total) && styles.bold]}>
      {header ? column.label : formatReportCell(column.key, row[column.key])}
    </Text>)}
  </View>
}
const currency = new Set(['taxAmount', 'taxAmt', 'netExcl', 'netIncl', 'mrp', 'cp', 'totalAmount', 'unitPrice', 'amount', 'netSales', 'commissionAmount', 'costValue', 'salesValue', 'discountAmount', 'netProfit', 'mrpValue', 'cpValue', 'billAmount', 'gstAmount', 'totalCollection', 'basicValue', 'rowTotal']);
const numericColumns = new Set([
  ...currency,
  'qtySold', 'qtyRefund', 'qtyRecieved', 'availableQty', 'qty', 'freeQty', 'packSize',
  'stockIn', 'stockOut', 'stockAdjust', 'openingBalance', 'closingBalance',
  'sales', 'freeSales', 'refund', 'kotCount', 'kotCancelled',
  'gst', 'profitPercent', 'salePercent', 'commission', 'taxPercent',
]);
const isDynamicNumericColumn = key =>
  /^paymentMode_\d+$/.test(key) ||
  /^gst[0-9.]+Sales$/.test(key) ||
  /^salesTax[0-9.]+$/.test(key);
function getTextAlignment(key) {
  if (key === 'id') return 'center';
  if (key === 'paymentMode') return 'center';
  return numericColumns.has(key) || isDynamicNumericColumn(key) ? 'right' : 'left';
}

export function formatReportCell(key, value) {
  if (value == null || value === '') {
    return key === 'billAmount' || key === 'paymentSummary' ? '-' : '';
  }
  const isCurrency = currency.has(key) || isDynamicNumericColumn(key);
  const numericValue =
    typeof value === 'number'
      ? value
      : (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN);
  return isCurrency && Number.isFinite(numericValue) ? `\u20B9${numericValue.toFixed(2)}` : value;
}
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 38,
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
    paddingHorizontal: rMS(3)
  },
  header: {
    backgroundColor: 'var(--module-field)',
    minHeight: 44,
    paddingHorizontal: rMS(3)
  },
  total: {
    minHeight: 44,
    backgroundColor: 'var(--module-field)',
    borderTopWidth: 0.8,
    borderTopColor: 'var(--border-color)'
  },
  cell: {
    paddingHorizontal: rMS(3),
    fontSize: 13,
    flexGrow: 1,
    color: 'var(--text-color)',
    textAlign: 'left',
    flexShrink: 0
  },
  bold: {
    fontWeight: '600',
    color: 'var(--module-link)'
  },
});
