import { useMemo } from 'react';
import { useSelector } from 'react-redux';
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
};

export function usePurchaseAccess() {
  const user = useSelector(state => state.auth.user);
  return useMemo(() => {
    // A session signed in before the server sent purchaseAccess: show everything; the server
    // still refuses what the role does not allow.
    const all = !user?.purchaseAccess;
    const access = user?.purchaseAccess || {};
    // can(screenName, action): action is 'view' (open the screen), 'add' or 'edit'. Screens
    // outside Purchase are always allowed here.
    const can = (screen, action = 'view') => {
      const area = AREA_OF[screen];
      if (!area || all) return true;
      return Number(access[area]?.[action]) === 1;
    };
    return { can, all };
  }, [user]);
}

