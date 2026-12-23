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
      await pause(80)
      button('Find product').click()
      await pause(100)
      button('Tea').click()
      await pause(100)
      if (el.querySelector('[aria-label="Existing offers"]')?.value !== '42')
        throw Error('No match loaded')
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
  reducer: (s = { auth: { user: { isAdmin: 1, businessName: 'Demo' } } }) => s,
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
      if (current === 'SettingScreen') {
        for (const label of [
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
  return count + 7
}
run()
  .catch(fail)
  .then((count) =>
    fetch('/result', {
      method: 'POST',
      body: JSON.stringify({ count, failed }),
    })
  )
