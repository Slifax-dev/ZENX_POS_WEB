export const ROUTE_MAP = {
  Dashboard: 'Dashboard',
  'Table Layout': 'TableLayoutScreen',
  Category: 'CategoryScreen',
  SubCategory: 'SubCategoryScreen',
  Products: 'ProductScreen',
  Units: 'UnitScreen',
  Brand: 'BrandScreen',
  Colour: 'ColorScreen',
  Size: 'SizeScreen',
  'Sales Man': 'SalesManScreen',
  'Tax/GST': 'TaxScreen',
  'Payment Modes': 'PaymentModeScreen',
  Customer: 'CustomerScreen',
  Users: 'UserScreen',
  Roles: 'RoleMasterScreen',
  'Access Levels': 'RoleAccessScreen',
  'Expenses Heads': 'ExpensesHeadScreen',
  Teams: 'TeamScreen',
  'Purchase Wise Discounts': 'PurchaseWiseSchemesScreen',
  'Product Wise Discounts': 'ItemWiseDiscountScreen',
  'Expenses Entry': 'ExpenseScreen',
  'Bill Formats': 'BillFormats',
  Coupons: 'CouponScreen',
  'Bill Buster': 'BillBusterScreen',
  'Happy Hours': 'HappyHourScreen',
  'Group Wise Discounts': 'GroupWiseDiscountScreen',
  'Sales/Billing': 'BillingScreen',
  Settings: 'SettingScreen',
  'Business Profile': 'BusinessSettingsScreen',
  // ADD THIS
  'Audit Log': 'AuditLogScreen',
  'Sales Report': 'SalesReportScreen',
  'Profit Margin Report': 'ProfitMarginReportScreen',
  'Payment Collection': 'PaymentCollectionScreen',
  'Bill Summary': 'BillSummaryReportScreen',
  'Tax Breakup': 'TaxBreakUpReportScreen',
  'Bill Wise Sales Report': 'BillWiseSalesReport',
  'Stock Adjustment Report': 'StockAdjustmentReportScreen',
  'Stock Movement Report': 'StockMovementReportScreen',
  'Stock Status Report': 'StockStatusReportScreen',
  'Transfer In Report': 'TransferInReportScreen',
  'Transfer Out Report': 'TransferOutReportScreen',
  'KOT Report': 'KOTReportScreen',
  'Sales Man Report': 'SalesManReportScreen',
  'Customer Sales Report': 'CustomerSalesReportScreen',
  // Stock
  'Stock Adjustment': 'StockAdjustmentScreen',
  'Stock Transfer Out': 'StockTransferOutScreen',
  'Stock Transfer In': 'StockTransferInScreen',
  'Day Close': 'DayCloseScreen',
  WhatsApp: 'WhatsAppScreen',
}

export function buildMenu(permissions) {
  return permissions
    .map((feature) => {
      const featureName = feature?.feature ?? feature?.featureName
      const subFeatures = feature?.subFeatures || []

      // ==========================================
      // FEATURE LEVEL
      // Dashboard, Sales/Billing, Day Close etc.
      // ==========================================

      const isFeatureLevel =
        subFeatures.length === 0 ||
        subFeatures.every(
          (sf) => (sf?.subFeature ?? sf?.subFeatureName) == null
        )

      if (isFeatureLevel) {
        const canViewFeature =
          Number(feature?.status ?? 1) === 1 &&
          (Number(feature?.view ?? feature?.isView) === 1 ||
            subFeatures.some((sf) => Number(sf?.view ?? sf?.isView) === 1))

        if (!canViewFeature) {
          return null
        }

        return {
          id: feature.featureId,
          title: featureName,
          items: [
            {
              label: featureName,
              id: feature.featureId,
            },
          ],
        }
      }

      // ==========================================
      // SUB FEATURE LEVEL
      // Masters, Reports, Expenses, Stock etc.
      // ==========================================

      const allowedSubFeatures = subFeatures
        .filter(
          (sf) =>
            Number(feature?.status ?? 1) === 1 &&
            Number(sf?.status ?? 1) === 1 &&
            Number(sf?.view ?? sf?.isView) === 1
        )
        .map((sf) => ({
          label: sf.subFeature ?? sf.subFeatureName,
          id: sf.subFeatureId,
        }))

      if (
        /report/i.test(featureName) &&
        allowedSubFeatures.some((item) =>
          /stock status|transfer/i.test(item.label || '')
        ) &&
        !subFeatures.some(
          (item) =>
            (item.subFeature ?? item.subFeatureName) ===
            'Stock Adjustment Report'
        )
      ) {
        allowedSubFeatures.push({
          label: 'Stock Adjustment Report',
          id: 'stock-adjustment-report',
        })
      }
      // No feature row exists for it yet; shown to anyone who can see stock reports, as the backend allows.
      if (
        /report/i.test(featureName) &&
        allowedSubFeatures.some((item) =>
          /stock status|stock adjustment|transfer/i.test(item.label || '')
        ) &&
        !subFeatures.some(
          (item) =>
            (item.subFeature ?? item.subFeatureName) === 'Stock Movement Report'
        )
      ) {
        allowedSubFeatures.push({
          label: 'Stock Movement Report',
          id: 'stock-movement-report',
        })
      }
      if (allowedSubFeatures.length === 0) {
        return null
      }

      return {
        id: feature.featureId,
        title: featureName,
        items: allowedSubFeatures,
      }
    })
    .filter(Boolean)
}

const AREA_OF = {
  PurchaseDashboardScreen: 'dashboard',
  PurchaseAnalyticsScreen: 'analytics',
  SupplierMasterScreen: 'suppliers',
  PurchaseOrderScreen: 'orders',
  GrnScreen: 'grn',
  PurchaseInvoiceScreen: 'invoices',
  PurchaseReturnScreen: 'returns',
  PurchaseNotesScreen: 'notes',
  SupplierPaymentScreen: 'payments',
  SupplierOutstandingScreen: 'outstanding',
  SupplierLedgerScreen: 'ledger',
  PurchaseReportsScreen: 'reports',
}
export const purchaseScreens = [
  {
    name: 'PurchaseDashboardScreen',
    label: 'Dashboard',
    icon: 'view-dashboard-outline',
  },
  {
    name: 'PurchaseAnalyticsScreen',
    group: 'Reports',
    label: 'Analytics',
    icon: 'chart-box-outline',
  },
  {
    name: 'SupplierMasterScreen',
    group: 'Masters',
    label: 'Supplier Masters',
    icon: 'account-group-outline',
  },
  {
    name: 'PurchaseOrderScreen',
    group: 'Orders & Receiving',
    label: 'Purchase Order',
    icon: 'clipboard-list-outline',
  },
  {
    name: 'GrnScreen',
    group: 'Orders & Receiving',
    label: 'GRN',
    icon: 'package-down',
  },
  {
    name: 'PurchaseInvoiceScreen',
    group: 'Orders & Receiving',
    label: 'Purchase Invoices',
    icon: 'file-document-outline',
  },
  {
    name: 'PurchaseReturnScreen',
    group: 'Returns & Notes',
    label: 'Purchase Return',
    icon: 'keyboard-return',
  },
  {
    name: 'PurchaseNotesScreen',
    group: 'Returns & Notes',
    label: 'Credit Note/Debit Note',
    icon: 'note-text-outline',
  },
  {
    name: 'SupplierPaymentScreen',
    group: 'Supplier Payments',
    label: 'Supplier Payments',
    icon: 'cash-multiple',
  },
  {
    name: 'SupplierOutstandingScreen',
    group: 'Supplier Payments',
    label: 'Supplier Outstanding',
    icon: 'scale-balance',
  },
  {
    name: 'SupplierLedgerScreen',
    group: 'Supplier Payments',
    label: 'Supplier Ledger',
    icon: 'book-open-variant',
  },
  {
    name: 'PurchaseReportsScreen',
    group: 'Reports',
    label: 'Purchase Reports',
    icon: 'file-chart-outline',
  },
].map((item) => ({ ...item, area: AREA_OF[item.name] }))

