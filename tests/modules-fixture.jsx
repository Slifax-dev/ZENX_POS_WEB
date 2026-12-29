import { printRaster } from '../src/dashboard/receiptPrint'
import TableLayout from '../src/dashboard/TableLayout'
import LoginAlerts from '../src/dashboard/LoginAlerts'
import { Receipt } from '../src/dashboard/Receipt'
async function testCompletion(el) {
  const click = async (label) => {
    const b = [...el.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === label
    )
    if (!b)
      throw Error('Missing ' + label + ' on ' + el.innerText.slice(0, 180))
    b.click()
    await pause(100)
  }
  const root = createRoot(el, { onUncaughtError: fail })
  try {
    current = 'Tables'
    root.render(
      <Provider store={store}>
        <MemoryRouter>
          <TableLayout pages={[]} />
        </MemoryRouter>
      </Provider>
    )
    await pause(160)
    await click('Add table')
    el.querySelector('[name=name]').value = 'T1'
    await click('Save')
    const table = () =>
      [...el.querySelectorAll('button')].find((b) =>
        b.textContent.includes('T1')
      )
    table().click()
    await pause(120)
    await click('Seat guests')
    await click('Save')
    if (!table().textContent.includes('Occupied'))
      throw Error('Seating not saved')
    current = 'Login alerts'
    let response, opened
    window.saleApi = (url, body) => {
      if (url === 'api/respondLoginAlert') response = body
      return {
        success: true,
        data: {
          alerts: response ? [] : [{ id: 43, deviceName: 'Demo terminal' }],
        },
      }
    }
    root.render(
      <LoginAlerts
        open={(s) => {
          opened = s
        }}
      />
    )
    await pause(180)
    await click('Yes, it was me')
    if (response?.response !== 'me' || !el.innerText.includes('You are logged in on this device'))
      throw Error('Missing recognised login follow-up')
    await click('Stay signed in here')
    if (opened || el.querySelector('dialog[open]')) throw Error('Stay signed in failed')
    response = undefined
    root.render(<LoginAlerts key="next-alert" open={name => { opened = name }} />)
    await pause(180)
    await click('No, secure my account')
    if (!el.innerText.includes('Secure your account')) throw Error('Missing security follow-up')
    await click('Change password')
    if (
      response?.alertId !== 43 ||
      response?.response !== 'not_me' ||
      opened !== 'Change Password'
    )
      throw Error('Alert action failed')
    current = 'Receipts'
    for (const id of [
      'BF001',
      'BF002',
      'BF003',
      'BF004',
      'BF005',
      'BF006',
      'BF007',
      'BF008',
      'BF009',
      'BF011',
    ]) {
      root.render(
        <Provider store={store}>
          <Receipt
            config={{ settings: { billFormatNumber: id } }}
            data={{
              items: [{ productFullName: 'Tea', qty: 1, salePrice: 55 }],
              billDetails: { netAmount: 55 },
            }}
            number={8}
          />
        </Provider>
      )
      await pause(55)
      const receipt = el.querySelector('.zen-receipt')
      const expected = ['BF004', 'BF005'].includes(id)
        ? 'A5'
        : ['BF003', 'BF008', 'BF011'].includes(id)
        ? '3inch'
        : 'A4'
      if (
        receipt?.dataset.layout !== expected ||
        !receipt.textContent.includes('Tea') ||
        !document.querySelector('.zen-paper')
      )
        throw Error('Format ' + id)
      if (id === 'BF003') {
        let bytes
        await printRaster(receipt, 58, async (b) => {
          bytes = b
        })
        if (
          bytes[0] !== 29 ||
          bytes[1] !== 118 ||
          bytes[4] !== 48 ||
          bytes.slice(8).filter((v) => v > 0).length < 50
        )
          throw Error('Thermal raster empty')
      }
    }
  } finally {
    root.unmount()
    delete window.saleApi
  }
}
import { Billing } from '../src/dashboard/Billing'
async function testSale(el) {
  current = 'Billing'
  const root = createRoot(el, { onUncaughtError: fail })
  const old = [window.confirm, window.prompt]
  window.confirm = () => true
  window.prompt = () => '1'
  const item = {
    productFullName: 'Tea',
    qty: 2,
    salePrice: 30,
    discountAmount: 5,
    productId: 4,
    variantId: 101,
    allowDiscount: 1,
    allowPriceOverride: 1,
    sizeName: '500 g',
    colourName: 'Blue',
    mrp: 40,
  }
  const packs = [
    { ...item, packSize: 500, unitTypeName: 'g', priority: 0 },
    { ...item, variantId: 102, packSize: 1, unitTypeName: 'kg', salePrice: 60, priority: 1 },
  ]
  let staffRequired = false
  let addedBy
  const added = []
  let scanned = false,
    discounted = false,
    held = false,
    returned = false,
    saved = false,
    refunded = false,
    cancelled = false,
    day = 0
  window.saleApi = (url, body) => {
    const answers = {
      'api/getDayCloseReport': { dayClosed: url === 'api/getDayCloseReport' && day++ >= 3 ? 1 : 0 },
      'api/getApplicableBillBuster': [],
      'api/getCustomers': { customers: [{ id: 22, customerName: 'Anu', mobile: '9999999999' }] },
      'api/getPendingDayCloses': { pendingDates: [] },
      'api/getSalesMans': { salesMans: [{ id: 7, smName: 'Kiran' }] },
      'api/getBillingSettings': {
        askQtyWhileAddingItems: Number(staffRequired),
        askSalesmanCode: Number(staffRequired),
        paymentModeId: 6,
        billFormatNumber: 'BF007',
        companyLogoOnBills: 1,
        qrCodeInBill: 1,
      },
      'api/getProfile': {
        businessName: 'Demo',
        upiId: 'demo@bank',
        logo: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="5" height="5"/%3E',
      },
      'api/getPaymentModes': {
        paymentModes: [
          { id: 6, paymentMode: 'Cash', allowChange: 1 },
          { id: 7, paymentMode: 'Card' },
        ],
      },
      'api/getTempBillItems':
        body?.billMode === 4
          ? {
              items: returned ? [{ ...item, qty: 1 }] : [],
              total: 27.5,
              subTotal: 30,
              totalDiscount: 2.5,
            }
          : { items: held ? [] : [item], subTotal: 60, totalDiscount: 5 },
      'api/getShortcutKeys': [
        { shortKey: 'F4', keyName: 'Qty Override' },
        { shortKey: 'F5', keyName: 'ReCall' },
        { shortKey: 'F6', keyName: 'Price Override' },
      ],
      'api/getBillCols': [
        { colName: 'Qty', appStatus: Number(staffRequired) },
        { colName: 'Product Name', appStatus: 1 },
        { colName: 'Amount', appStatus: 1 },
      ],
      'api/getSuspendedItems': [{ suspendedNumber: 9 }],
      'api/searchEanCode': body?.searchStr === '222222' ? packs : [item],
      'api/searchProducts': packs.map(pack => ({
        ...pack, variantCode: 'HIDDEN123', hsnCode: '1234', eanCode: '456789',
        discountPercentage: 10, allowWeighingScale: 0,
      })),
      'api/getPrint': {
        items: [item],
        billDetails: { netAmount: 55 },
        payments: [{ paymentModeId: 6, amount: 55 }],
      },
    }
    if (url === 'api/addProductToTemp') {
      added.push(body.variantId)
      addedBy = body.smId
    }
    if (
      url === 'api/addProductToTemp' &&
      body.variantId === 101 &&
      body.qty === 1
    )
      scanned = true
    if (url === 'api/updateTempProductDiscount' && body.discountValue === 1)
      discounted = true
    if (url === 'api/updateTempProductQty' && body.qty === 3)
      window.saleQty = body.variantId
    if (url === 'api/updateTempProductSalePrice' && body.salePrice === 35)
      window.salePrice = body.variantId
    if (url === 'api/suspendBill') held = true
    if (url === 'api/resumeSuspendedBill' && body.suspendedNumber === 9)
      held = false
    if (url === 'api/addRefundProductToTemp') returned = true
    if (url === 'api/saveRefundBill')
      refunded =
        body.total === 27.5 &&
        body.paymentModes[0].amount === 27.5 &&
        body.billNumber === 8
    if (url === 'api/overingBill') cancelled = body.billNo === 8
    if (url === 'api/saveBill') {
      saved = body.additionalCharges === 5 && body.total === 60 && body.paymentModes[0].amount === 60
      return { success: true, data: { billNo: 8 } }
    }
    return { success: true, data: answers[url] }
  }
  const click = async (label) => {
    const b = [...el.querySelectorAll('button')].find(
      (b) =>
        (b.textContent.trim() === label ||
          b.getAttribute('aria-label') === label) &&
        !b.matches(':disabled')
    )
    if (!b) throw Error('Missing ' + label + ' ' + el.innerText.slice(0, 300))
    b.click()
    await pause(100)
  }
  try {
    root.render(
      <Provider store={store}>
        <MemoryRouter>
          <section className="pos-page billing-page"><Billing pages={[]} /></section>
        </MemoryRouter>
      </Provider>
    )
    await pause(300)
    if (!el.innerText.includes('55.00')) throw Error('Cart total')
    if (!el.querySelector('dialog[open]')?.innerText.includes('Try Again') ||
        !el.querySelector('.sale-layout:disabled')?.innerText.includes('55.00'))
      throw Error('Expected a disabled cart behind the day close dialog')
    await click('Try Again')
    if (el.querySelector('dialog[open]') || !el.querySelector('.sale-layout:enabled'))
      throw Error('Expected billing to unlock after day close')
    el.querySelector('[name=code]').value = '8901234567890'
    await click('Add barcode')
    async function scanPacks() {
      el.querySelector('[name=code]').value = '222222'
      await click('Add barcode')
      const picker = el.querySelector('dialog[data-kind=variants][open]')
      if (!picker?.innerText.includes('1 kg') || picker.querySelectorAll('tbody tr').length !== 2)
        throw Error('Variant picker missing packs')
      return picker
    }
    await scanPacks()
    await click('Close')
    if (added.join() !== '101') throw Error('Cancel added a variant')
    const picker = await scanPacks()
    picker.querySelector('tbody tr:last-child td').click()
    await pause(120)
    await scanPacks()
    await click('Select variant 1')
    if (added.join() !== '101,102,101') throw Error('Wrong barcode selection')
    const productInput = el.querySelector('[name=product]')
    async function typeProduct(value) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(productInput, value)
      productInput.dispatchEvent(new Event('input', { bubbles: true }))
      await pause(120)
    }
    await typeProduct('Te')
    if (el.querySelector('.matches')) throw Error('Premature search')
    await typeProduct('Tea')
    const inputBox = productInput.getBoundingClientRect()
    const resultsBox = el.querySelector('.matches').getBoundingClientRect()
    if (Math.abs(inputBox.left - resultsBox.left) > 1 ||
        Math.abs(inputBox.width - resultsBox.width) > 1 ||
        Math.abs(resultsBox.top - inputBox.bottom - 4) > 1)
      throw Error('Search dropdown alignment')
    const pack = [...el.querySelectorAll('.matches button')].find(b => b.textContent.includes('1 kg'))
    if (!pack?.innerText.includes('MRP')) throw Error('Missing search pack or MRP')
    const matches = el.querySelector('.matches')
    if (matches.querySelectorAll('button').length !== 2 ||
        /Details|Weigh|HIDDEN123/.test(matches.innerText) ||
        !['2.', 'HSN: 1234', 'EAN: 456789', '10% Off'].every(t => pack.innerText.includes(t)))
      throw Error('Product search row mismatch')
    pack.querySelector('.match-price').click()
    await pause(120)
    if (productInput.value || el.querySelector('.matches')) throw Error('Search did not clear')
    if (added.join() !== '101,102,101,102') throw Error('Wrong search selection')
    await click('Grid')
    const card = el.querySelector('.bill-cards article')
    if (
      !card?.innerText.includes('500 g') ||
      !card.innerText.includes('Blue') ||
      !card.innerText.includes('55.00')
    )
      throw Error('Grid product layout')
    async function inline(label, value) {
      await click(label + ' for Tea')
      const input = el.querySelector('.line-input')
      if (!input) throw Error('Inline editor missing')
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      ).set.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await pause(25)
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
      )
      await pause(130)
    }
    await inline('Quantity', '3')
    await inline('Sale price', '35')
    if (window.saleQty !== 101 || window.salePrice !== 101)
      throw Error('Inline changes not submitted')
    await click('Table')
    if (!el.querySelector('.bill-table [aria-selected=true]'))
      throw Error('Table selection missing')
    await click('Help & Shortcuts (F2)')
    const panel = el.querySelector('dialog.help-keys[open]')
    const shortcuts = panel?.querySelectorAll('.help-keys-grid button')
    if (panel?.querySelector('h3')?.textContent !== 'Help Keys' ||
        panel.querySelector('table') || panel.innerText.includes('Availability') ||
        shortcuts.length !== 3 || !shortcuts[1].disabled ||
        shortcuts[0].querySelector('kbd')?.textContent !== 'F4' ||
        shortcuts[0].offsetTop !== shortcuts[1].offsetTop ||
        shortcuts[2].offsetTop <= shortcuts[0].offsetTop)
      throw Error('Help Keys grid or disabled state')
    shortcuts[0].click()
    await pause(100)
    // Quantity and price are typed in the table; Escape leaves them unchanged.
    const leaveBox = async (label) => {
      const input = el.querySelector('input[aria-label^="' + label + '"]')
      if (!input) throw Error(label + ' box did not open in the table')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await pause(80)
    }
    if (el.querySelector('.help-keys')) throw Error('Help Keys stayed open')
    await leaveBox('Quantity')
    for (const key of ['F2', 'Escape', 'F2', 'F2']) {
      const open = !!el.querySelector('.help-keys[open]')
      window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
      await pause(80)
      if (!!el.querySelector('.help-keys[open]') === open) throw Error('Help key ' + key)
    }
    await click('Qty')
    await leaveBox('Quantity')
    await click('Price')
    await leaveBox('Sale price')
    await click('Item discount')
    const discountInput = el.querySelector(
      '.discount-entry input[placeholder="Enter discount value"]'
    )
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    ).set.call(discountInput, '1')
    discountInput.dispatchEvent(new Event('input', { bubbles: true }))
    await pause(50)
    await click('Apply')
    if (!scanned || !discounted) throw Error('Barcode or item discount failed')
    await click('Hold')
    el.querySelector('[name=customerName]').value = 'Test'
    await click('Save')
    await click('Recall')
    el.querySelector('.billing-table-scroll tbody tr').click()
    await pause(60)
    await click('Recall')
    for (const label of ['Refund', 'Cancel bill', 'Reprint']) {
      await click(label)
      el.querySelector('[name=number]').value = '8'
      const lookup = el.querySelector('dialog[open] .billing-form')
      const radios = lookup.querySelectorAll('input[type=radio]')
      if (!lookup.elements.date.readOnly || radios.length !== 2) throw Error('Date selection')
      radios[1].click()
      await pause(50)
      if (lookup.elements.date.readOnly) throw Error('Previous date locked')
      radios[0].click()
      await pause(50)
      lookup.querySelector('button[type=submit]').click()
      await pause(130)
      if (label === 'Refund') {
        await click('Return item')
        await click('Done')
        await click('Confirm refund')
        await click('Confirm Refund')
      }
      if (label === 'Cancel bill') {
        await click('Confirm cancellation')
        await click('Confirm Cancel')
      }
      await click('Close')
    }
    if (!el.querySelector('.billing-options:disabled') || !el.querySelector('.checkout:disabled'))
      throw Error('Payment available before review')
    await click('Proceed to Check out')
    if (!productInput.matches(':disabled')) throw Error('Product editing during checkout')
    const mobile = el.querySelector('[name=mobile]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(mobile, 'Anu')
    mobile.dispatchEvent(new Event('input', { bubbles: true }))
    await pause(750)
    const match = el.querySelector('.customer-matches button')
    if (!match?.innerText.includes('9999999999')) throw Error('Customer search')
    match.click()
    await pause(120)
    await click('Remove customer')
    await click('Add/Modify Products')
    if (productInput.matches(':disabled')) throw Error('Product editing stayed locked')
    await click('Proceed to Check out')
    async function editCharge(initial, amount, action) {
      el.querySelector('.sale-fields button').click()
      await pause(100)
      const dialog = el.querySelector('dialog[data-kind=charges][open]')
      const input = dialog.querySelector('input')
      if (input.value !== initial || document.activeElement !== input)
        throw Error('Unexpected charge value or focus')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, amount)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await pause(50)
      dialog.querySelector('.billing-actions button[type=' + action + ']').click()
      await pause(100)
    }
    await editCharge('', '5', 'submit')
    await editCharge('5', '12', 'button')
    if (!el.querySelector('.payable').innerText.includes('60.00')) throw Error('Charge cancel')
    await click('Remove charge from summary')
    if (!el.querySelector('.payable').innerText.includes('55.00')) throw Error('Charge removal')
    await editCharge('', '5', 'submit')
    await click('Checkout')
    await click('Card')
    await click('Cash')
    const cash = el.querySelector('.mode-buttons [aria-pressed=true]')
    if (!cash?.innerText.includes('Cash') || getComputedStyle(cash).backgroundImage === 'none')
      throw Error('Selected payment mode is not highlighted')
    await click('Confirm Payment & Print Bill')
    for (let i = 0; i < 30 && !el.querySelector('.bill-qr'); i++)
      await pause(100)
    if (
      !el.querySelector('.bill-qr')?.naturalWidth ||
      !el.querySelector('.zen-receipt img:not(.bill-qr)') ||
      el.querySelector('.zen-receipt')?.dataset.variant !== 'textile'
    )
      throw Error('Sale receipt did not apply preferences')
    if (
      !saved ||
      !refunded ||
      !cancelled ||
      held ||
      !el.innerText.includes('Bill 8 saved')
    )
      throw Error(
        'Billing payloads ' +
          JSON.stringify({ saved, refunded, cancelled, held })
      )
    staffRequired = true
    day = 2
    root.render(
      <Provider store={store}>
        <MemoryRouter>
          <section className="pos-page billing-page"><Billing key="staff" pages={[]} /></section>
        </MemoryRouter>
      </Provider>
    )
    await pause(300)
    const barcode = el.querySelector('[name=code]')
    if (document.activeElement !== barcode) throw Error('Barcode not focused')
    barcode.value = '123456789'
    await click('Add barcode')
    const salesperson = el.querySelector('[data-kind=staff] select')
    salesperson.value = '7'
    salesperson.dispatchEvent(new Event('change', { bubbles: true }))
    await pause(50)
    await click('Select')
    if (String(addedBy) !== '7' || !document.activeElement.matches('.line-input'))
      throw Error('Salesperson and inline quantity flow')
  } finally {
    root.unmount()
    delete window.saleApi
    ;[window.confirm, window.prompt] = old
  }
}
import WiseDiscount from '../src/screens/WiseDiscount'
import Happy from '../src/screens/HappyHourScreen'
import Bill from '../src/screens/BillBusterScreen'
import Coupons from '../src/screens/CouponScreen'
async function testPromotions(el) {
  for (const name of [
    'ItemWiseDiscountScreen',
    'PurchaseWiseSchemesScreen',
    'GroupWiseDiscountScreen',
    'Coupons',
    'Bill',
    'Happy',
  ]) {
    current = name
    const root = createRoot(el)
    const Screen = { Coupons, Bill, Happy }[name] || WiseDiscount
    const button = (t) =>
      Array.from(el.querySelectorAll('button')).find((x) =>
        x.textContent.includes(t)
      )
    try {
      root.render(
        <Provider store={store}>
          <Screen name={name} />
        </Provider>
      )
      await pause(120)
      if (Screen === Happy || Screen === Bill) {
        button('AI Offer Ideas').click()
        await pause(90)
        if (window.ideaCalls) throw Error('Unexpected idea request')
        button('Generate ideas').click()
        await pause(90)
        if (!el.innerText.includes('Mock ideas')) throw Error('Missing ideas')
        window.ideaCalls = 0
        button('Close').click()
        await pause(90)
      }
      const add = el.querySelector('header .retail-primary')
      add.click()
      await pause(150)
      if (!el.querySelector('input[type=date]'))
        throw Error('No promotion dates')
      if (!/^(Item|Purchase)/.test(name)) continue
      const input = el.querySelector('input[type=text]')
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      ).set.call(input, 'Tea')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await pause(450)
      button('Tea').click()
      await pause(100)
      // Purchase wise, like the app, does not load a saved offer.
      if (name.startsWith('Purchase')) {
        if (el.innerText.includes('Saved offer')) throw Error('Unexpected offer load')
        continue
      }
      if (!el.innerText.includes('Saved offer')) throw Error('No match loaded')
      window.lastOffer = null
      button('Update discount').click()
      await pause(140)
      if (
        window.lastOffer?.id !== 42 ||
        window.lastOffer.variantId !== 101 ||
        window.lastOffer.fromDate !== '01-12-2026'
      )
        throw Error('Wrong update ' + JSON.stringify(window.lastOffer))
    } catch (e) {
      fail(e)
    } finally {
      root.unmount()
    }
  }
}
import ProductScreen from '../src/screens/ProductScreen'
import '../src/dashboard/Destinations.css'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'
import Module from '../src/modules/Module'
import { moduleNames, childrenOf } from '../src/modules/routes'
import '../src/index.css'
import '../src/dashboard/Workspace.css'
const store = configureStore({
  reducer: (
    s = {
      roleAccess: { allowRefund: 1, allowDiscount: 1, allowPriceOverride: 1 },
      auth: { user: { isAdmin: 1, businessName: 'Demo' } },
    }
  ) => s,
})
const pages = moduleNames.map((name) => ({
  name,
  label: name,
  path: '/' + name,
}))
const failed = []
let current
const fail = (e) =>
  failed.push([
    current,
    String(e?.message || e).slice(0, 150),
    e?.stack?.split('\n')[1],
  ])
window.alert = () => {}
window.onerror = (m, url, l, c, e) => fail(e || m)
window.onunhandledrejection = (e) => fail(e.reason)
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
async function testProducts(el) {
  current = 'ProductScreen'
  const root = createRoot(el, { onUncaughtError: fail })
  const originalConfirm = window.confirm
  const click = async (selector) => {
    const btn = el.querySelector(selector)
    if (!btn || btn.matches(':disabled'))
      throw Error('Missing action ' + selector)
    btn.click()
    await pause(110)
  }
  try {
    root.render(
      <Provider store={store}>
        <ProductScreen purchaseLocked={false} />
      </Provider>
    )
    await pause(250)
    await click('[aria-label="View Tea"]')
    if (!el.querySelector('dialog')?.innerText.includes('Variant Qty'))
      fail('Product preview quantity missing')
    await click('dialog button')
    await click('[aria-label="Edit Tea"]')
    await click('.product-steps button:nth-child(2)')
    if (el.querySelectorAll('.variant-cards button').length !== 2)
      fail('Variant cards missing')
    await click('.variant-cards button:first-child')
    const qtyInputs = [...el.querySelectorAll('#product-variant label')].filter(
      (label) => label.textContent.trim() === 'Variant Qty'
    )
    if (
      qtyInputs.length !== 1 ||
      !qtyInputs[0].querySelector('input[readonly]')
    )
      fail('Expected one read-only quantity field')
    if (el.querySelector('[name="packSize"]').value !== '500')
      fail('Card did not load saved pack')
    for (const theme of ['light', 'dark']) {
      el.dataset.theme = theme
      const section = getComputedStyle(el.querySelector('#product-variant'))
      if (section.colorScheme !== theme) fail('Unexpected product theme')
    }
    window.confirm = () => false
    await click('[aria-label="Delete V1"]')
    if (window.variantRequests?.length) fail('Cancel submitted a deletion')
    window.confirm = () => true
    await click('[aria-label="Delete V1"]')
    if (el.querySelector('[aria-label="Delete V1"]'))
      fail('Deleted variant still visible')
    if (el.querySelectorAll('.variant-cards button').length !== 1)
      fail('Remaining variant missing')
    await click('[aria-label="Delete V2"]')
    if (JSON.stringify(window.variantRequests) !== '[101]')
      fail('Unexpected delete request')
    await click('.product-footer button')
    await click('.products .primary')
    if (!el.querySelector('#product-basic')) fail('Add form missing')
    await click('.product-steps button:last-child')
    if (
      el.querySelectorAll('.product-heading[aria-expanded=true]').length !== 4
    )
      fail('Expand all did not open all sections')
    await click('.product-footer button')
    await click('.products .tools button:first-child')
    if (!el.querySelector('input[type=file][accept*="csv"]'))
      fail('Bulk upload missing')
    await click('.products:not([hidden]) .tools .primary')
    if (!el.querySelector('#product-basic')) fail('Add from bulk upload failed')
    await click('.product-steps button:nth-child(3)')
    await click('.control-grid input[role=switch]')
    if (!el.querySelector('.control-grid input:checked'))
      fail('Billing control switch did not toggle')
  } finally {
    window.confirm = originalConfirm
    root.unmount()
  }
}
async function run() {
  const el = document.getElementById('root')
  el.className = 'retail-workspace'
  let count = 0
  for (const page of pages)
    for (const child of [null, childrenOf[page.name]].filter(
      (v) => v !== undefined
    )) {
      current = child || page.name
      if (current === 'BusinessSettingsScreen') {
        window.saleApi = (url, body) => {
          if (url === 'api/getProfile') return { success: true, data: {
            businessName: 'Zenx Retail', businessTypeTitle: 'Retail', email: 'owner@example.org',
            mobile: '9876543210', contactPerson: 'Owner', address: 'Main Road, Block 2, Market Junction',
            stateName: 'Telangana', city: 'Hyderabad', gstCode: '36', pincode: '500001',
            businessTypeId: 8, stateId: 5,
          } }
          if (url === 'api/updateProfile') {
            window.savedBusiness = JSON.parse(body.get('data'))
            return { success: true }
          }
          throw Error('Unexpected business request ' + url)
        }
      }
      el.dataset.theme = 'dark'
      const root = createRoot(el, { onUncaughtError: fail })
      root.render(
        <Provider store={store}>
          <MemoryRouter
            initialEntries={[{ pathname: page.path, state: { child } }]}
          >
            <Module page={page} pages={pages} plan={{}} />
          </MemoryRouter>
        </Provider>
      )
      for (let i = 0; i < 30; i++) {
        await pause(40)
        if (el.innerText && !el.innerText.startsWith('Loading ')) break
      }
      await pause(85)
      if (!el.innerText.trim() || el.innerText.startsWith('Loading '))
        fail('Blank or still loading')

      const panel = el.querySelector('.web-module')
      if (panel) {
        for (const mode of ['dark', 'light']) {
          el.dataset.theme = mode
          const style = getComputedStyle(panel)
          if (
            style.color !== getComputedStyle(el).color ||
            style.colorScheme !== mode
          )
            fail('Incorrect module theme: ' + mode)
          if (mode === 'dark') {
            const nodes = Array.from(
              panel.querySelectorAll('div,input,textarea,select,span')
            ).filter(
              (n) =>
                n.offsetWidth &&
                n.offsetHeight &&
                !n.closest('[data-print-preview]')
            )
            const largeWhite = nodes.find(
              (n) =>
                n.offsetWidth > panel.clientWidth * 0.7 &&
                n.offsetHeight > panel.clientHeight * 0.65 &&
                getComputedStyle(n).backgroundColor === 'rgb(255, 255, 255)'
            )
            if (largeWhite) fail('White content area in dark mode')
            const unreadable = nodes.find(
              (n) =>
                n.childElementCount === 0 &&
                (n.innerText?.trim() || n.tagName === 'INPUT') &&
                getComputedStyle(n).color === 'rgb(0, 0, 0)' &&
                current !== 'WhatsAppScreen'
            )
            if (unreadable)
              fail(
                'Black foreground in dark mode ' +
                  unreadable.outerHTML.slice(0, 105)
              )
          }
          const child = panel.firstElementChild
          if (
            child &&
            mode === 'dark' &&
            getComputedStyle(child).backgroundColor === 'rgb(255, 255, 255)'
          )
            fail('White screen in dark mode')
        }
        el.dataset.theme = 'dark'
      }
      if (current === 'BusinessSettingsScreen') {
        const field = name => el.querySelector('[aria-label="' + name + '"]')
        const settings = el.querySelector('.business-scroll')
        const submit = el.querySelector('.business-update')
        if (!settings || !submit) throw Error('Missing business settings')
        for (const width of [288, 360, 710, 920, 1280]) {
          el.style.width = width + 'px'
          for (const theme of ['dark', 'light']) {
            el.dataset.theme = theme
            await pause(35)
            const fields = el.querySelectorAll('.business-field input, .business-field textarea')
            if (fields.length !== 18 || [...fields].some(input => input.offsetHeight < 40))
              fail('Business input sizing ' + width)
            if (settings.scrollWidth > settings.clientWidth + 1 || panel.scrollWidth > panel.clientWidth + 1)
              fail('Business overflow ' + width)
            const left = el.querySelector('.business-sidebar section').getBoundingClientRect()
            const right = el.querySelector('.business-details').getBoundingClientRect()
            if (width >= 920 ? left.width < 260 || left.right > right.left : left.bottom > right.top)
              fail('Business sidebar ' + width)
            const footer = submit.getBoundingClientRect().top
            settings.scrollTop = settings.scrollHeight
            await pause(25)
            if (submit.getBoundingClientRect().top !== footer) fail('Business footer moved')
            settings.scrollTop = 0
          }
        }
        el.style.width = ''
        if (!field('Business Name').readOnly || !field('Store Address').readOnly || field('Email').readOnly)
          fail('Business read-only fields')
        async function enter(name, value) {
          const input = field(name)
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
          input.dispatchEvent(new Event('input', { bubbles: true }))
          await pause(65)
        }
        await enter('Email', 'invalid')
        submit.click()
        await pause(90)
        if (window.savedBusiness || document.activeElement !== field('Email')) fail('Email validation')
        await enter('Email', 'shop@example.org')
        await enter('GST No.', '29abc')
        if (field('State Code').value !== '29') fail('GST state code')
        submit.click()
        await pause(110)
        if (window.savedBusiness?.email !== 'shop@example.org' || window.savedBusiness?.gstNumber !== '29ABC' ||
            window.savedBusiness?.businessTypeId !== 8 || window.savedBusiness?.stateId !== 5)
          fail('Business update payload')
        delete window.savedBusiness
        delete window.saleApi
      }
      if (current === 'SettingScreen') {
        for (const label of [
          'Hardware Settings',
          'Payment Integrations',
          'Billing/Tax',
          'Bill Cols. Display',
          'Billing View',
          'Key Mapping',
          'Hot Keys',
          'Session Timeout',
        ]) {
          const tab = [...el.querySelectorAll('*')].find(
            (e) => !e.children.length && e.textContent.trim() === label
          )
          if (!tab) {
            fail('Missing tab ' + label)
            break
          }
          tab.click()
          await pause(120)
          const content = el.querySelector('[data-settings-panel]')
          if (!content || !content.innerText.trim()) throw Error('Missing settings panel ' + label)
          await document.fonts.ready
          for (const width of [288, 340, 710, 1100]) {
            el.style.width = width + 'px'
            for (const mode of ['dark', 'light']) {
              el.dataset.theme = mode
              await new Promise(resolve => requestAnimationFrame(resolve))
              const menu = el.querySelector('nav[aria-label="Settings"]')
              if (getComputedStyle(menu).flexDirection !== (width < 800 ? 'row' : 'column'))
                fail(label + ' wrong menu layout at ' + width)
              if (content.scrollWidth > content.clientWidth + 2 || panel.scrollWidth > panel.clientWidth + 2)
                fail(label + ' overflow at ' + width + ' ' + mode)
              const clipped = [...content.querySelectorAll('div,button')].find(node =>
                node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 3 &&
                !node.closest('[role=region]') && getComputedStyle(node).textOverflow !== 'ellipsis'
              )
              if (clipped) fail(label + ' clipped at ' + width + 'px in ' + mode + ': ' + clipped.innerText.slice(0, 60))
              if (getComputedStyle(content).color !== getComputedStyle(el).color)
                fail(label + ' theme mismatch ' + mode)
              if (label === 'Payment Integrations' && !content.innerText.includes('Requested'))
                fail('Missing pending integration')
              if (label === 'Hot Keys') {
                const table = content.querySelector('table')
                if (!table?.innerText.includes('Inactive') || table.rows[1].cells.length !== 6)
                  fail('Missing hot key row')
              }
            }
          }
          el.style.width = ''
          if (label === 'Billing View' || label === 'Session Timeout') {
            const grid = label === 'Billing View'
            const choice = [...el.querySelectorAll('*')].find(
              (e) =>
                !e.children.length &&
                e.textContent.trim() === (grid ? 'Grid view' : '15 min')
            )
            if (!choice) fail('Missing option ' + label)
            else {
              choice.click()
              await pause(100)
              if (
                localStorage.getItem(
                  grid ? 'billingViewMode' : 'sessionTimeoutMinutes'
                ) !== (grid ? 'grid' : '15')
              )
                fail('Did not save ' + label)
            }
          }
        }
      }
      const labels = {
        PurchaseOrderScreen: 'New PO',
        GrnScreen: 'New GRN',
        PurchaseInvoiceScreen: 'New invoice',
        PurchaseReturnScreen: 'New return',
        SupplierMasterScreen: 'New supplier',
        SupplierPaymentScreen: 'Make payment',
      }
      if (labels[current]) {
        const action = [...el.querySelectorAll('*')].find(
          (e) => !e.children.length && e.textContent.trim() === labels[current]
        )
        if (!action) fail('Missing create action: ' + labels[current])
        else {
          const before = document.body.innerText
          action.click()
          await pause(300)
          if (document.body.innerText === before)
            fail('Create action did not open')
        }
      }
      root.unmount()
      count++
    }
  await testProducts(el)
  await testPromotions(el)
  await testSale(el)
  await testCompletion(el)
  return count + 11
}
run()
  .catch(fail)
  .then((count) =>
    fetch('/result', {
      method: 'POST',
      body: JSON.stringify({ count, failed }),
    })
  )
