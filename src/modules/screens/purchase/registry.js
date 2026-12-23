// Purchase menu: screens, their menu section, order and icons.
import PurchaseDashboardScreen from './PurchaseDashboardScreen';
import PurchaseAnalyticsScreen from './PurchaseAnalyticsScreen';
import SupplierMasterScreen from './SupplierMasterScreen';
import PurchaseOrderScreen from './PurchaseOrderScreen';
import GrnScreen from './GrnScreen';
import PurchaseInvoiceScreen from './PurchaseInvoiceScreen';
import SupplierPaymentScreen from './SupplierPaymentScreen';
import SupplierOutstandingScreen from './SupplierOutstandingScreen';
import SupplierLedgerScreen from './SupplierLedgerScreen';
import PurchaseReturnScreen from './PurchaseReturnScreen';
import PurchaseNotesScreen from './PurchaseNotesScreen';
import PurchaseReportsScreen from './PurchaseReportsScreen';

export const PURCHASE_SCREENS = [
  { name: 'PurchaseDashboardScreen', label: 'Dashboard', icon: 'view-dashboard-outline', component: PurchaseDashboardScreen },
  { name: 'PurchaseAnalyticsScreen', group: 'Reports', label: 'Analytics', icon: 'chart-box-outline', component: PurchaseAnalyticsScreen },
  { name: 'SupplierMasterScreen', group: 'Masters', label: 'Supplier Masters', icon: 'account-group-outline', component: SupplierMasterScreen },
  { name: 'PurchaseOrderScreen', group: 'Orders & Receiving', label: 'Purchase Order', icon: 'clipboard-list-outline', component: PurchaseOrderScreen },
  { name: 'GrnScreen', group: 'Orders & Receiving', label: 'GRN', icon: 'package-down', component: GrnScreen },
  { name: 'PurchaseInvoiceScreen', group: 'Orders & Receiving', label: 'Purchase Invoices', icon: 'file-document-outline', component: PurchaseInvoiceScreen },
  { name: 'PurchaseReturnScreen', group: 'Returns & Notes', label: 'Purchase Return', icon: 'keyboard-return', component: PurchaseReturnScreen },
  { name: 'PurchaseNotesScreen', group: 'Returns & Notes', label: 'Credit Note/Debit Note', icon: 'note-text-outline', component: PurchaseNotesScreen },
  { name: 'SupplierPaymentScreen', group: 'Supplier Payments', label: 'Supplier Payments', icon: 'cash-multiple', component: SupplierPaymentScreen },
  { name: 'SupplierOutstandingScreen', group: 'Supplier Payments', label: 'Supplier Outstanding', icon: 'scale-balance', component: SupplierOutstandingScreen },
  { name: 'SupplierLedgerScreen', group: 'Supplier Payments', label: 'Supplier Ledger', icon: 'book-open-variant', component: SupplierLedgerScreen },
  { name: 'PurchaseReportsScreen', group: 'Reports', label: 'Purchase Reports', icon: 'file-chart-outline', component: PurchaseReportsScreen },
];

export const PURCHASE_ROUTES = PURCHASE_SCREENS.map(screen => screen.name);
