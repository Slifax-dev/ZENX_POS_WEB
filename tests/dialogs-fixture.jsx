import { createRoot } from 'react-dom/client'
import { SaleDialog, ConfirmSale, AmountEntry } from '../src/dashboard/SaleDialog'
import { VariantPicker } from '../src/dashboard/BillingProducts'
import Subcategory from '../src/components/AddNewSubCategoryModal'
import Size from '../src/components/AddNewSizeModal'
import Picker from '../src/modules/components/EANVariantPickerModal'
import Keypad from '../src/modules/components/QtyPriceKeypad'
import { ReasonModal } from '../src/modules/purchase/ui'
import Charges from '../src/dashboard/AdditionalChargesModal'
import Category from '../src/components/AddNewCategoryModal'
import QuickAdd from '../src/components/QuickAddMasterModal'
import Details from '../src/components/ViewProductVariantsModal'
import { Modal } from '../src/screens/PromotionShared'
import { Dialog } from '../src/pages/auth/AuthControls'
import Account from '../src/dashboard/AccountDialog'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import Requests from '../src/components/PasswordResetRequestsModal'
import Scanner from '../src/components/BarcodeScanner'
import AiButton from '../src/ai/AiButton'
import { CashfreeCheckoutModal, SuccessModal } from '../src/modules/browser'
import { Alert } from '../src/modules/native'
import '../src/index.css'
import '../src/dashboard/Workspace.css'
import '../src/dashboard/Destinations.css'
import '../src/screens/Products.css'

const close = () => {}
const title = 'Product ' + 'A'.repeat(75)
const product = { productFullName: title, variantId: 1, productId: 2 }
const store = configureStore({ reducer: (state = {}) => state })
Object.defineProperty(navigator, 'mediaDevices', { value: undefined })
const cases = {
  password: <Requests onClose={close} />,
  scanner: <Scanner close={close} />,
  ai: <AiButton name="Tea" />,
  checkout: <CashfreeCheckoutModal checkout={{}} title={title} onClose={close} />,
  account: <Provider store={store}><Account title="Change Password" user={{}} close={close} /></Provider>,
  logout: <Provider store={store}><Account title="Logout" user={{}} close={close} /></Provider>,
  subcategory: <Subcategory categories={[]} onClose={close} />,
  master: <Size onClose={close} />,
  charges: <Charges initialValue="" onSave={close} close={close} />,
  category: <Category onClose={close} />,
  size: <QuickAdd field="sizeId" onClose={close} />,
  details: <Details data={{ productDetails: product, variants: [product] }} onClose={close} />,
  variants: <VariantPicker variants={[product]} close={close} />,
  amount: <AmountEntry entry={{ title: 'Quantity', value: 1 }} close={close} />,
  discount: <AmountEntry entry={{ title: 'Discount', discount: true, max: 200 }} close={close} />,
  confirm: <ConfirmSale question={{ title: 'Cancel bill?', message: title }} close={close} />,
  billing: <SaleDialog title={title} close={close}><div style={{ height: 1400 }}>Long list</div></SaleDialog>,
  promotion: <Modal wide title={title} close={close}><div style={{ height: 1400 }}>Offers</div></Modal>,
  login: <Dialog title={title} close={close}>Account</Dialog>,
  success: <SuccessModal visible message="Saved" onClose={close} />,
  alert: null,
  reason: <ReasonModal visible title="Reason" message="Enter reason" onClose={close} />,
  picker: <Picker isVisible items={[product]} ean="1234" onClose={close} />,
  keypad: <Keypad visible topInset={550} label="Quantity" value="456" onClose={close} />,
}
const failed = []
const root = createRoot(document.querySelector('#root'), {
  onUncaughtError: (error) => failed.push(error.message),
})
async function check() {
  for (const [name, element] of Object.entries(cases)) {
    root.render(<section key={name} className="retail-workspace pos-page billing-page">{element}</section>)
    if (name === 'alert') Alert.alert('Delete?', title, [{ text: 'Cancel' }, { text: 'Delete' }])
    await new Promise(resolve => setTimeout(resolve, 180))
    if (name === 'ai') {
      document.querySelector('#root button')?.click()
      await new Promise(resolve => setTimeout(resolve, 150))
    }
    const labels = { picker: 'Select variant', keypad: 'Numeric keypad', reason: 'Reason' }
    const dialog = document.querySelector(labels[name] ? '[aria-label="' + labels[name] + '"]' : 'dialog[open], .checkout-dialog')
    if (!dialog) {
      failed.push(name + ' did not open')
      continue
    }
    const box = dialog.getBoundingClientRect()
    if ((name !== 'keypad' && (Math.abs(box.x + box.width / 2 - document.documentElement.clientWidth / 2) > 1 ||
        Math.abs(box.y + box.height / 2 - innerHeight / 2) > 1)) ||
        box.right > innerWidth || box.bottom > innerHeight ||
        box.x < 10 || box.y < 10 || dialog.scrollWidth > dialog.clientWidth + 1)
      failed.push([name, box, dialog.scrollWidth, dialog.clientWidth])
    const buttons = [...dialog.querySelectorAll('.dialog-footer button, .billing-actions button')]
    if (buttons.length === 2) {
      const [a, b] = buttons.map(button => button.getBoundingClientRect())
      if (Math.abs(a.width - b.width) > 1 || (a.bottom > b.top && a.right + 6 > b.left))
        failed.push(name + ' footer')
    }
    if (name === 'alert') dialog.close()
  }
  await fetch('/result', { method: 'POST', body: JSON.stringify({
    count: Object.keys(cases).length, width: innerWidth, height: innerHeight, failed,
  }) })
}
check()
