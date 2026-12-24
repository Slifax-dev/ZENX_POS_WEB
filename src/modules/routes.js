import { purchaseScreens } from '../dashboard/menu.js'
export const reports = {
  PaymentCollectionScreen: 'payment',
  SalesReportScreen: 'sales',
  ProfitMarginReportScreen: 'profit',
  BillSummaryReportScreen: 'bills',
  TaxBreakUpReportScreen: 'tax',
  BillWiseSalesReport: 'billwise',
  StockAdjustmentReportScreen: 'adjustment',
  StockMovementReportScreen: 'movement',
  StockStatusReportScreen: 'stock',
  TransferInReportScreen: 'in',
  TransferOutReportScreen: 'out',
  KOTReportScreen: 'kot',
  SalesManReportScreen: 'salesman',
  CustomerSalesReportScreen: 'customer',
}
export const childrenOf = {
  SettingScreen: 'AddNewHotKeyScreen',
  StockAdjustmentScreen: 'AddStockAdjustmentScreen',
  StockTransferInScreen: 'AddStockTransferInScreen',
  StockTransferOutScreen: 'AddStockTransferOutScreen',
}
export const moduleNames = [
  ...Object.keys(reports),
  ...Object.keys(childrenOf),
  'BusinessSettingsScreen',
  'BillFormats',
  'AuditLogScreen',
  'WhatsAppScreen',
  ...purchaseScreens.map((x) => x.name),
]
