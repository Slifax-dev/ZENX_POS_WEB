export const ICON_MAP = {
  Dashboard: {
    default: 'HomeIcon',
    active: 'FillDashboardIcon',
  },
  'Sales/Billing': {
    default: 'SalesIcon',
    active: 'FillSalesIcon',
  },
  Expenses: {
    default: 'ExpensesIcon',
    active: 'FillExpensesIcon',
  },
  'Expenses Entry': {
    default: 'ExpensesIcon',
    active: 'FillExpensesIcon',
  },
  'Day Close': {
    default: 'DayIcon',
    active: 'FillDayIcon',
  },
  // "Day Close": { default: 'DayIcon' },
  Masters: { default: 'ProductIcon' },
  Products: {
    default: 'ProductIcon',
    active: 'FillProductIcon',
  },
  Combos: {
    default: 'KITMasterIcon',
    active: 'FillKITMasterIcon',
  },
  Brand: {
    default: 'ProductIcon',
    active: 'FillProductIcon',
  },
  Size: {
    default: 'ProductIcon',
    active: 'FillProductIcon',
  },
  Colour: {
    default: 'ProductIcon',
    active: 'FillProductIcon',
  },
  Teams: {
    default: 'UserIcon',
    active: 'FillUserAccessIcon',
  },
  'Sales Man': {
    default: 'UserIcon',
    active: 'FillUserAccessIcon',
  },
  'Stock Adjustment': {
    default: 'StockIcon',
    active: 'StockIcon',
  },
  'Purchase Wise Discounts': {
    default: 'Promotion',
    active: 'FillPromotionIcon',
  },
  'Product Wise Discounts': {
    default: 'Promotion',
    active: 'FillPromotionIcon',
  },
  'Group Wise Discounts': {
    default: 'Promotion',
    active: 'FillPromotionIcon',
  },
  Complimentory: {
    default: 'Promotion',
    active: 'FillPromotionIcon',
  },
  'Profit Margin Report': { default: 'ReportIcon' },
  Reports: { default: 'ReportIcon' },
  Customer: {
    default: 'CustomerIcon',
    active: 'FillUserAccessIcon',
  },
  Promotions: {
    default: 'Promotion',
    active: 'FillPromotionIcon',
  },
  Users: {
    default: 'UserAccessIcon',
    active: 'FillUserAccessIcon',
  },
  'Access Levels': {
    default: 'AccessIcon',
    active: 'FillAccessIcon',
  },
  Help: { default: 'HelpIcon' },
  'Salon & Spa': { default: 'UserIcon' },
  Appointments: { default: 'DayIcon' },
  Settings: {
    default: 'HardwareIcon',
    active: 'FillHardwareIcon',
  },
  'Bill Formats': {
    default: 'BillFormatIcon',
    active: 'FillBillFormatIcon',
  },
  'Business Profile': {
    default: 'UserIcon',
    active: 'FillUserAccessIcon',
  },
  'Audit Log': {
    default: 'ReportIcon',
    active: 'ReportIcon',
  },
  'Sales Report': {
    default: 'SalesReportIcon',
    active: 'SalesReportIcon',
  },
  'KIT Master': {
    default: 'KITMasterIcon',
    active: 'FillKITMasterIcon',
  },
  Coupons: {
    default: 'CouponIcon',
    active: 'FillCouponIcon',
  },
  'Bill Buster': {
    default: 'BillBusterIcon',
    active: 'FillBillBusterIcon',
  },
  'Happy Hours': {
    default: 'HappyHourIcon',
    active: 'FillHappyHourIcon',
  },
  Roles: {
    default: 'RoleIcon',
    active: 'FillRoleIcon',
  },
  Category: {
    default: 'CategoryIcon',
    active: 'FillCategoryIcon',
  },
  SubCategory: {
    default: 'SubCategoryIcon',
    active: 'FillSubCategoryIcon',
  },
  Units: {
    default: 'UnitIcon',
    active: 'FillUnitIcon',
  },
  'Tax/GST': {
    default: 'TaxIcon',
    active: 'FillTaxIcon',
  },
  'Payment Modes': {
    default: 'PaymentModeIcon',
    active: 'FillPaymentModeIcon',
  },
  'Expenses Heads': {
    default: 'ExpenseHeadIcon',
    active: 'FillExpenseHeadIcon',
  },
  'Payment Collection': {
    default: 'PaymentCollectionIcon',
    active: 'FillPaymentCollectionIcon',
  },
  'Bill Summary': {
    default: 'BillSummaryIcon',
    active: 'FillBillSummaryIcon',
  },
  'Tax Breakup': {
    default: 'TaxBreakUpIcon',
    active: 'FillTaxBreakUpIcon',
  },
  'Customer Sales Report': {
    default: 'CustomerSalesReportIcon',
    active: 'FillCustomerSalesReportIcon',
  },
  'Bill Wise Sales Report': {
    default: 'BillWiseSalesReportIcon',
    active: 'FillBillWiseSalesReportIcon',
  },
  'Stock Status Report': {
    default: 'StockStatusReport',
    active: 'FillStockStatusReport',
  },
  'Stock Adjustment Report': {
    default: 'StockStatusReport',
    active: 'FillStockStatusReport',
  },
  'Transfer In Report': {
    default: 'TransferInReportIcon',
    active: 'FillTransferInReportIcon',
  },
  'Transfer Out Report': {
    default: 'TransferOutReportIcon',
    active: 'FillTransferOutReportIcon',
  },
  'Sales Man Report': {
    default: 'SalesManReportIcon',
    active: 'FillSalesManReportIcon',
  },
  'Stock Transfer Out': {
    default: 'TransferOutReportIcon',
    active: 'FillTransferOutReportIcon',
  },
  'Stock Transfer In': {
    default: 'TransferInReportIcon',
    active: 'FillTransferInReportIcon',
  },
  WhatsApp: {
    default: 'whatsapp',
    active: 'whatsapp',
  },
}

const assets = import.meta.glob('./icons/*.svg', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
})
export const iconUrl = (name) =>
  assets['./icons/' + name + '.svg'] || assets['./icons/HelpIcon.svg']
