import '../src/index.css'
import '../src/dashboard/Workspace.css'
import '../src/dashboard/Billing.css'
import '../src/dashboard/BillingModals.css'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { X, ReceiptText } from 'lucide-react'
import { Receipt } from '../src/dashboard/Receipt'
import { SaleDialog } from '../src/dashboard/SaleDialog'
const store = configureStore({ reducer: { auth: (s = { user: { businessName: 'Zen Mart' } }) => s } })
const data = {
  businessDetails: { name: 'Zen Mart', mobile: '9999999999', address: 'Main Road, Hyderabad', gstNo: '36ABCDE1234F1Z5' },
  billDetails: { billNumber: 76, billDate: '28-12-2026', subTotal: 165, discountAmount: 5, gstAmount: 7.62, netAmount: 160, userName: 'Admin' },
  items: [{ productFullName: 'Tea Powder', qty: 1, salePrice: 55, mrp: 60 }, { productFullName: 'Sunflower Oil', qty: 1, salePrice: 110, mrp: 120, discountAmount: 5 }],
  taxBreakup: [{ taxPercentage: 5, taxableAmount: 152.38, gstAmount: 7.62 }],
  payments: [{ paymentMode: 'Cash', amount: 160 }],
}
createRoot(document.getElementById('root')).render(
  <Provider store={store}><section className="pos-page billing-page">
    <SaleDialog wide kind="receipt" icon={ReceiptText} title="Bill 76 saved" close={() => {}}>
      <Receipt config={{ settings: { billFormatNumber: 'BF003', descriptions: ['Thank you, visit again'] } }} data={data} number={76} date="28-12-2026" label="">
        <button><X size={16} />Close</button>
      </Receipt>
    </SaleDialog>
  </section></Provider>
)
