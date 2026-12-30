import './Billing.css'
import { VariantPicker, ProductMatches } from './BillingProducts'
import {
  Barcode, CalendarCheck, Info, CalendarX, RefreshCw, ArrowRight, Package, Gift,
  Camera,
  Search,
  ShoppingCart,
  Keyboard,
  UserPlus,
  Plus,
  X,
  Banknote,
  ReceiptText,
} from 'lucide-react'
import AdditionalChargesModal from './AdditionalChargesModal'
import { AmountEntry, SaleDialog } from './SaleDialog'
import BarcodeScanner from '../components/BarcodeScanner'
import { BillingCustomerDialog, SalespersonDialog } from './BillingPeople'
import { HelpKeys } from './HelpKeys'
import { billColumns, shortcut } from './billingPreferences'
import { SaleDialog as Modal, ConfirmSale } from './SaleDialog'
import { BillItems } from './BillItems'
import { billBusterChoices } from './billBuster'
import { BillBusterDialog } from './BillBusterDialog'
import { useState, useRef, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { subDays, format } from 'date-fns'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod, changeMethod } from '../api/axiosInstance'
import { businessToday } from '../utils/serverClock'
import {
  active,
  result,
  useData,
  useAction,
  money,
  closed,
  displayDate,
  today,
} from './operations'
import { quote, discountBody, defaultMode } from './tenders'
import { PaymentDialog } from './PaymentDialog'
import { BillDialog } from './BillDialog'
import { Receipt } from './Receipt'
import { openAfterSale } from './printer'
import { getMethod } from '../api/axiosInstance'
import { WeightDialog } from './WeightDialog'
import { Table, Status } from './Tables'

// Who last passed the day close check, and for which business date. Reopening
// billing then stays usable while the same check runs again in the background.
let dayCheckPassed = {}
// Set when the cashier moves to another page, so the next visit drops the bill
// discount applied at checkout, as the app does.
const LEFT_BILLING = 'zenxpos.leftBilling'

export function Billing({ pages }) {
  const navigate = useNavigate()
  const user = useSelector((s) => s.auth?.user)
  const businessDate = today()
  const passedBefore =
    dayCheckPassed.user === user && dayCheckPassed.date === businessDate
  const current = useData(api.zenxposGetDayCloseReport, {
    date: displayDate(today()),
  })
  const yesterday = useData(api.zenxposGetDayCloseReport, {
    date: format(subDays(businessToday(), 1), 'dd-MM-yyyy'),
  })
  const pending = useData(api.zenxposGetPendingDayCloses)
  const incomplete = [current, yesterday, pending].find(
    (q) => q.loading || q.error
  )
  const closePage = pages.find((p) => p.name === 'DayCloseScreen')
  const rechecking =
    passedBefore && [current, yesterday, pending].every((q) => !q.error)
  // No loading text: billing just stays locked until the check answers.
  const checking = !!incomplete && !rechecking
  let gate = checking && incomplete.error ? <Status query={incomplete} /> : null
  const todayClosed = closed(current.data?.dayClosed)
  const dates = pending.data?.pendingDates ?? []
  const dayOpen =
    !todayClosed && closed(yesterday.data?.dayClosed) && !dates.length
  useEffect(() => {
    if (incomplete) return
    dayCheckPassed = dayOpen ? { user, date: businessDate } : {}
  }, [incomplete, dayOpen, user, businessDate])
  if (!incomplete && !dayOpen) {
    const initialDate = todayClosed
      ? displayDate(today())
      : dates[0] || format(subDays(businessToday(), 1), 'dd-MM-yyyy')
    function retry() {
      current.refresh()
      yesterday.refresh()
      pending.refresh()
    }
    gate = (
      <SaleDialog
        kind="day-close"
        title={todayClosed ? 'Today is already closed' : initialDate + ' is not closed'}
        close={() => navigate('/dashboard')}
      >
        <CalendarX className="billing-status-icon" />
        <p>
          {todayClosed
            ? 'Billing is unavailable because today’s business day is closed.'
            : <>Please close {initialDate}
                {dates.length > 1 && ` and ${dates.length - 1} more pending ${dates.length === 2 ? 'day' : 'days'}`}
                {' '}before starting billing for today.</>}
        </p>
        {!closePage && <p>Ask your administrator for Day Close access.</p>}
        <div className="dialog-footer">
          {!todayClosed && <button onClick={retry}><RefreshCw size={16} />Try Again</button>}
          <button
            className="primary"
            disabled={!closePage}
            onClick={() => navigate(closePage.path, { state: { initialDate } })}
          >
            <CalendarCheck size={16} />{todayClosed ? 'View Day Close' : 'Day Close'}{!todayClosed && <ArrowRight size={15} />}
          </button>
        </div>
      </SaleDialog>
    )
  }
  return (
    <>
      <Sale blocked={checking || !!gate} canCreate={pages.some((p) => p.name === 'CustomerScreen')} />
      {gate}
    </>
  )
}
const idOf = (m) => m.paymentModeId ?? m.id
function Sale({ canCreate, blocked }) {
  const { allowRefund, allowDiscount, allowPriceOverride } = useSelector(
    (s) => s.roleAccess
  )
  const [reviewing, setReviewing] = useState(false)
  const [scaleItem, setScaleItem] = useState(null)
  const [stockError, setStockError] = useState(null)
  const [pendingItem, setPendingItem] = useState(null)
  const barcodeInput = useRef(null)
  const pendingQuantity = useRef(null)
  const [paying, setPaying] = useState(false)
  const [selection, select] = useState(null)
  const [question, ask] = useState(null)
  const [grid, setGrid] = useState(
    () => localStorage.getItem('billingViewMode') === 'grid'
  )
  function switchView(value) {
    setGrid(value)
    localStorage.setItem('billingViewMode', value ? 'grid' : 'table')
  }
  function confirmAction(title, message, onYes) {
    ask({ title, message, onYes })
  }
  const [entry, setEntry] = useState(null)
  const [lastBill, setLastBill] = useState(null)
  function enter(title, value, onSave, options = {}) {
    setEntry({ title, value, onSave, ...options })
  }
  const [scan, setScan] = useState(false)
  const [creating, create] = useState(false)
  const [variants, setVariants] = useState(null)
  const [meta, setMeta] = useState({})
  const keyOf = (r) => r.productId + '-' + r.variantId
  function choose(r) {
    run(async () => {
      if (r)
        await result(
          postMethod(api.zenxposUpdateManualDiscount, {
            customerId: r.id,
            discountPercentage: Number(r.discount || 0),
            discountValue: '',
          })
        )
      else {
        await result(changeMethod(api.zenxposClearManualDiscount))
        setBusterApplied(false)
      }
      setCustomer(r)
      findCustomer('')
      refresh()
    })
  }
  function barcode(code) {
    setScan(false)
    const text = String(code).trim()
    if (!text) return
    setSearch('')
    setVariants(null)
    run(async () => {
      const found = await result(
        postMethod(api.zenxposSearchEANCode, { searchStr: text })
      )
      if (!Array.isArray(found) || !found.length)
        throw Error('Barcode not found')
      const group = found.filter(item => item.productId === found[0].productId)
      if (group.length === 1) await add(group[0], undefined, true)
      else setVariants(group)
    })
  }
  const [dialog, show] = useState('')
  const [info, inspect] = useState(null)
  const [editingCharge, setEditingCharge] = useState(false)
  const [charge, setCharge] = useState('')
  function resetPayment() {
    setReviewing(false)
    setEditingCharge(false)
    setCharge('')
  }
  function reset() {
    select(null)
    setMeta({})
    resetPayment()
    setCustomer(null)
    setSm('')
    findCustomer('')
    refresh()
  }
  function details(r) {
    run(async () => {
      const data = await result(
        postMethod(api.zenxposGetProductDetails, {
          productId: r.productId,
          variantId: r.variantId,
        })
      )
      inspect({
        ...r,
        ...(data.product || data.productDetails),
        ...(data.variant || data.variantDetails),
        ...(data.controls || data.productControl),
      })
    })
  }
  function applyDiscount(r, text) {
    if (text === undefined)
      return enter(
        r ? 'Item discount' : 'Bill discount',
        r ? 0 : customer?.discount || 0,
        (t) => applyDiscount(r, t),
        {
          discount: true,
          applied: r && Number(r.discountAmount) > 0 ? 'Product discount already applied' : undefined,
          percent: !r && Number(customer?.discount) > 0,
          max: r ? r.qty * r.salePrice : subtotal,
        }
      )
    run(async () => {
      const body = discountBody(text, r ? r.qty * r.salePrice : subtotal)
      if (!body) return
      await result(
        postMethod(
          r
            ? api.zenxposUpdateTempProductDiscount
            : api.zenxposUpdateManualDiscount,
          {
            ...body,
            ...(r
              ? { productId: r.productId, variantId: r.variantId }
              : { customerId: customer?.id || '' }),
          }
        )
      )
      refresh()
    })
  }
  const [offers, setOffers] = useState(null)
  const [busterApplied, setBusterApplied] = useState(false)
  const [customer, setCustomer] = useState(null)
  const [customerText, findCustomer] = useState('')
  const [customerQuery, setCustomerQuery] = useState('')
  const customerTerm = customerText.trim()
  useEffect(() => {
    if (customerTerm.length < 3) return
    const timer = setTimeout(() => setCustomerQuery(customerTerm), 600)
    return () => clearTimeout(timer)
  }, [customerTerm])
  const [smId, setSm] = useState('')
  const [search, setSearch] = useState('')
  // Row highlighted with the up and down arrow keys in the item search list.
  const [match, setMatch] = useState(-1)
  const [receipt, setReceipt] = useState(null)
  const [cleanup, setCleanup] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const cart = useData(api.zenxposGetTempBillItems)
  const settings = useData(api.zenxposGetBillingSettings)
  const hardware = useData(api.zenxposGetHardwareSettings)
  const profile = useData(api.zenxposGetProfile)
  const config = {
    settings: settings.data,
    hardware: hardware.data,
    profile: profile.data,
  }
  const askStaff = Number(settings.data?.askSalesmanCode) === 1
  const staff = useData(askStaff && api.zenxposGetSalesMans, active)
  const modes = useData(api.zenxposGetPaymentModes, active)
  const searchCustomers = reviewing && customerTerm.length >= 3 && customerTerm === customerQuery
  const customers = useData(searchCustomers && api.zenxposGetCustomers, {
    ...active,
    customerType: '',
    searchStr: customerTerm,
  })
  const query = search.trim()
  const products = useData(query.length >= 3 && api.zenxposSearchProducts, { searchStr: query })
  const { busy, run } = useAction()
  const d = cart.data || {}
  const rows = (d.items || []).map((r) => ({
    ...meta[keyOf(r)],
    ...r,
    key: keyOf(r),
    size: r.size ?? r.sizeName,
    colour: r.colour ?? r.colourName ?? r.colorName ?? r.color,
    salePrice:
      Number(r.priceOverride) ||
      Number(r.salePrice) ||
      Number(r.sale_price) ||
      0,
  }))
  const live = rows.filter((r) => !Number(r.voidFlag))
  const selected =
    rows.find((r) => r.key === selection) || live.at(-1) || rows.at(-1)
  const canPrice = (r) =>
    !!Number(allowPriceOverride) && Number(r.allowPriceOverride) === 1
  function saveField(r, field, text) {
    const value = Number(text)
    if (
      !/^\d+(\.\d*)?$/.test(String(text)) ||
      !(value > 0) ||
      !Number.isFinite(value)
    )
      return toast.error('Enter a positive number')
    if (field === 'qty' && !Number(r.allowDecimals) && !Number.isInteger(value))
      return toast.error('Enter a whole quantity')
    if (Number(r.voidFlag) || (field === 'salePrice' && !canPrice(r))) return
    change(
      field === 'qty'
        ? api.zenxposUpdateTempProductQty
        : api.zenxposUpdateTempProductSalePrice,
      { productId: r.productId, variantId: r.variantId, [field]: value }
    )
  }
  const methods = modes.data?.paymentModes || []
  // A recalled bill can come back with zero totals although its lines have values,
  // so a total the server does not give is added up from the lines, as on the app.
  const sumLines = (value) =>
    Number(live.reduce((sum, r) => sum + (Number(value(r)) || 0), 0).toFixed(2))
  const subtotal =
    Number(d.subTotal) > 0
      ? Number(d.subTotal)
      : sumLines((r) => Number(r.qty) * r.salePrice)
  const discount =
    Number(d.totalDiscount) > 0
      ? Number(d.totalDiscount)
      : sumLines((r) => r.discountAmount)
  const gst =
    Number(d.totalGst) > 0 ? Number(d.totalGst) : sumLines((r) => r.gstAmount)
  const base = Number((subtotal - discount + Number(charge)).toFixed(2))
  const { round, total } = quote(base, defaultMode(methods), [], '')
  const invalid =
    !/^(?:\d+)?(?:\.\d{1,2})?$/.test(charge) ||
    Number(charge) < 0 ||
    !Number.isFinite(base)
  const refresh = () => {
    setVariants(null)
    cart.refresh()
    setSearch('')
  }
  async function update(url, body, editQty = false, item) {
    try {
      await result(postMethod(url, body))
    } catch (error) {
      const message = String(error.response?.data?.message || error.message)
      if (!item || !/insufficient stock|not enough stock|out of stock|stock (is )?(low|insufficient|not available)|exceeds? (the )?available stock/i.test(message)) throw error
      setStockError({ name: item.productFullName || item.productName, message })
      return
    }
    // Barcode, search and variant picks all add through this URL.
    if (url === api.zenxposAddProductToTemp || url === api.zenxposUpdateTempProductQty) {
      // rows still holds the cart from before this save.
      const before = live.find((r) => r.key === keyOf(body))
      const adding = url === api.zenxposAddProductToTemp
      const qty = adding ? Number((Number(before?.qty || 0) + body.qty).toFixed(3)) : body.qty
      const name = item?.productFullName || item?.productName || before?.productFullName || before?.productName
      if (!before) toast.success('Product added', { description: name })
      else if (qty !== Number(before.qty))
        toast.success(qty > Number(before.qty) ? 'Quantity increased' : 'Quantity decreased', {
          description: (name ? name + ' · ' : '') + 'Qty ' + qty,
        })
    }
    if (body?.variantId) select(keyOf(body))
    if (editQty) pendingQuantity.current = keyOf(body)
    refresh()
  }
  function change(url, body, editQty = false, item) {
    run(() => update(url, body, editQty, item))
  }
  function add(r, weight, inside = false, salesperson = '') {
    if (askStaff && !salesperson) {
      setPendingItem({ item: r, weight })
      return
    }
    if (weight == null && Number(r.allowWeighingScale) && Number(r.allowDecimals)) {
      setScaleItem({ item: r, save: qty => add(r, qty, false, salesperson) })
      return
    }
    const promptQty = Number(settings.data?.askQtyWhileAddingItems)
    const inlineQty = grid || billColumns(columns.data).qty
    if (weight == null && (Number(r.allowWeighingScale) || (promptQty && !inlineQty)))
      return enter('Quantity', 1, (q) => add(r, q, false, salesperson), {
        whole: !Number(r.allowDecimals),
      })
    const qty = weight ?? 1
    if (
      !Number.isFinite(qty) ||
      qty <= 0 ||
      (!Number(r.allowDecimals) && !Number.isInteger(qty))
    )
      return toast.error('Invalid quantity')
    setMeta((prev) => ({ ...prev, [keyOf(r)]: r }))
    return (inside ? update : change)(api.zenxposAddProductToTemp, {
      productId: r.productId,
      variantId: r.variantId,
      qty,
      mrp: r.mrp,
      salePrice: r.salePrice,
      wholeSalePrice: r.wholeSalePrice,
      costPrice: r.costPrice,
      gstPercentage: r.taxPercent,
      billMode: 1,
      customerType: customer?.customerType || '',
      smId: salesperson,
    }, !!promptQty && weight == null, r)
  }
  function checkout({ payments, used, total, round }) {
    if (
      invalid ||
      !used.length ||
      !live.length ||
      !(total > 0) ||
      uncertain
    )
      return
    run(async () => {
      for (const method of used) {
        const label = String(method.paymentMode)
          .toLowerCase()
          .replace(/\s/g, '')
        const gateway = ['cashfree', 'pinelabs'].find((k) => label.includes(k))
        if (gateway)
          await result(
            postMethod(api.zenxposInitializeIntegration(gateway), {})
          )
      }
      const body = {
        customerId: customer?.id || '',
        smId,
        subTotal: Number(subtotal.toFixed(2)),
        discount,
        gst,
        roundOffValue: round,
        additionalCharges: Number(charge),
        total,
        billMode: 1,
        paymentModes: payments,
      }
      let saved
      try {
        saved = await result(postMethod(api.zenxposSaveBill, body))
      } catch (e) {
        if (e.isAxiosError && (!e.response || e.response.status >= 500))
          setUncertain(true)
        throw e
      }
      openAfterSale(hardware.data).catch((e) =>
        toast.warning('Bill saved. Check cash drawer. ' + e.message)
      )
      let printed
      const date = String(saved?.billDate || displayDate(today())).split(
        /[ T]/
      )[0]
      const billDate = /^\d{4}-/.test(date) ? displayDate(date) : date
      if (saved?.billNo)
        try {
          printed = await result(
            postMethod(api.zenxposGetPrint, {
              billNumber: Number(saved.billNo),
              billDate,
            })
          )
        } catch {
          toast.warning('Using local receipt. Reprint for the full invoice.')
        }
      setPaying(false)
      setLastBill({ number: saved?.billNo, total, date: billDate })
      setReceipt({
        data: printed?.billDetails
          ? printed
          : {
              items: live,
              customerDetails: customer,
              billDetails: {
                subTotal: subtotal,
                discountAmount: discount,
                gstAmount: gst,
                otherCharges: charge,
                roundOff: round,
                netAmount: total,
              },
              payments: payments.map((p) => ({
                ...p,
                paymentMode: methods.find(
                  (m) => Number(idOf(m)) === p.paymentModeId
                )?.paymentMode,
              })),
            },
        date: billDate,
        number: saved?.billNo,
        total,
        method: used[0].paymentMode,
        rows: live,
      })
      setSearch('')
      try {
        await result(changeMethod(api.zenxposClearTempBill))
      } catch {
        setCleanup(true)
        toast.warning(
          'Bill saved. Verify the previous cart before starting another sale.'
        )
      }
      cart.refresh()
    })
  }
  const columns = useData(api.zenxposGetBillCols)
  const mappings = useData(api.zenxposGetShortcutKeys)
  const billRef = useRef(null)
  const [help, setHelp] = useState(null)
  function openHelp() {
    const bill = billRef.current
    if (!bill || bill.disabled) return
    const controls = bill.querySelectorAll('button[data-action]:enabled')
    setHelp({
      side: bill.querySelector('.sale-right'),
      buttons: new Map(Array.from(controls, button => [button.dataset.action, button])),
    })
  }
  useEffect(() => {
    if (
      reviewing ||
      scaleItem ||
      stockError ||
      pendingItem ||
      question ||
      paying ||
      entry ||
      variants ||
      scan ||
      creating ||
      dialog ||
      info ||
      receipt ||
      busy ||
      offers ||
      uncertain
    )
      return
    function handle(e) {
      if (help) {
        if (e.key === 'Escape' || e.key === 'F2') {
          e.preventDefault()
          if (!e.repeat) setHelp(null)
        }
        return
      }
      const action = shortcut(
        e,
        Array.isArray(mappings.data) ? mappings.data : []
      )
      // A scanner types like a keyboard: with the cursor outside every box,
      // send what it types to the barcode box.
      if (
        !action && e.key.length === 1 && e.key !== ' ' &&
        !e.ctrlKey && !e.metaKey && !e.altKey &&
        !e.target.closest?.('input, textarea, select, [contenteditable]') &&
        !document.querySelector('dialog[open]')
      )
        barcodeInput.current?.focus({ preventScroll: true })
      if (!action || billRef.current?.disabled) return
      e.preventDefault()
      if (action === 'help') return openHelp()
      const target = billRef.current
      const button = target?.querySelector('[data-action="' + action + '"]')
      if (button && !button.disabled) button.click()
      else toast.info('Action unavailable for this bill or item')
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [
    reviewing,
    scaleItem,
    stockError,
    pendingItem,
    question,
    paying,
    entry,
    variants,
    scan,
    creating,
    dialog,
    info,
    mappings.data,
    busy,
    receipt,
    offers,
    uncertain,
    help,
  ])
  const readyToScan = !busy && !blocked && !reviewing && !receipt && !!cart.data && !!settings.data
  useEffect(() => {
    if (!readyToScan || document.querySelector('dialog[open]')) return
    const requested = pendingQuantity.current
    pendingQuantity.current = null
    if (requested) {
      const qty = billRef.current?.querySelector('[aria-selected=true] [data-edit="qty"]')
      if (qty?.dataset.rowKey === requested) {
        qty.click()
        return
      }
    }
    barcodeInput.current?.focus({ preventScroll: true })
  }, [readyToScan])

  useEffect(() => () => sessionStorage.setItem(LEFT_BILLING, '1'), [])
  useEffect(() => {
    if (!cart.data || !sessionStorage.getItem(LEFT_BILLING)) return
    sessionStorage.removeItem(LEFT_BILLING)
    if (!cart.data.items?.length) return
    run(async () => {
      await result(postMethod(api.zenxposUpdateManualDiscount, {
        customerId: '', discountPercentage: 0, discountValue: '',
      }))
      cart.refresh()
    })
  }, [cart, run])

  // Store offers are offered to every cashier, with or without the manual discount right.
  function checkOffers(automatic = false) {
    run(async () => {
      const schemes = await result(
        postMethod(api.zenxposGetApplicableBillBuster, { totalAmount: total })
      )
      const choices = billBusterChoices(schemes)
      if (choices.length) setOffers(choices)
      else if (!automatic) toast.info('No Bill Buster offers for this bill')
    })
  }
  function applyOffers(picked) {
    run(async () => {
      try {
        // Product offers first, then a whole bill discount, as on the app.
        for (const offer of [...picked].sort((a, b) => b.product - a.product))
          await result(
            postMethod(
              offer.product ? api.zenxposApplyBillBuster : api.zenxposUpdateManualDiscount,
              offer.body
            )
          )
        setOffers(null)
        setBusterApplied(true)
      } finally {
        refresh()
      }
    })
  }
  function toggleReview() {
    if (!reviewing) {
      setBusterApplied(false)
      setSearch('')
      setReviewing(true)
      checkOffers(true)
      return
    }
    run(async () => {
      await result(postMethod(api.zenxposUpdateManualDiscount, {
        customerId: '', discountPercentage: 0, discountValue: '',
      }))
      resetPayment()
      findCustomer('')
      refresh()
    })
  }
  function nextSale() {
    if (busy || cleanup) return
    select(null)
    setMeta({})
    setReceipt(null)
    setCustomer(null)
    resetPayment()
    setSm('')
    findCustomer('')
  }
  // Type in the table itself; the keypad is only for views without a box.
  function typeInTable(r, field, keypad) {
    const cell = billRef.current?.querySelector(
      '[data-edit="' + field + '"][data-row-key="' + CSS.escape(String(r.key)) + '"]'
    )
    if (cell) cell.click()
    else keypad()
  }
  function itemActions(r) {
    const voided = !!Number(r.voidFlag)
    return (
      <div className="tools [&_button]:min-h-[30px]! [&_button]:px-[9px]! [&_button]:py-[5px]! [&_button]:text-xs! [&_button]:rounded-[7px]!" data-line={voided ? 'void' : 'active'}>
        {!voided && (
          <>
            <button
              data-action="qty"
              onClick={() =>
                // As on the app, a weighed item opens the scale instead of the keypad.
                Number(r.allowWeighingScale) === 1 && Number(r.allowDecimals) === 1
                  ? setScaleItem({ item: r, save: qty => saveField(r, 'qty', qty) })
                  : typeInTable(r, 'qty', () =>
                      enter('Quantity', r.qty, (q) => saveField(r, 'qty', q), {
                        whole: !Number(r.allowDecimals),
                      })
                    )
              }
            >
              Qty
            </button>
            {canPrice(r) && (
              <button
                data-action="price"
                onClick={() =>
                  typeInTable(r, 'salePrice', () =>
                    enter('Sale price', r.salePrice, (p) =>
                      saveField(r, 'salePrice', p)
                    )
                  )
                }
              >
                Price
              </button>
            )}
            {!!Number(r.allowDecimals) && !!Number(r.allowWeighingScale) && (
              <button
                onClick={() =>
                  setScaleItem({ item: r, save: qty => saveField(r, 'qty', qty) })
                }
              >
                Weigh
              </button>
            )}
            {!!Number(allowDiscount) && !!Number(r.allowDiscount) && (
              <button data-action="discount" onClick={() => applyDiscount(r)}>
                Item discount
              </button>
            )}
          </>
        )}
        <button onClick={() => details(r)}>Details</button>
        <button
          data-action="void"
          onClick={() =>
            confirmAction(
              voided ? 'Restore item' : 'Void item',
              (voided ? 'Restore ' : 'Void ') + r.productFullName + '?',
              () =>
                change(api.zenxposUpdateVoid, {
                  productId: r.productId,
                  variantId: r.variantId,
                  voidFlag: voided ? 0 : 1,
                })
            )
          }
        >
          {voided ? 'Restore' : 'Void'}
        </button>
      </div>
    )
  }
  if (receipt)
    return (
      <SaleDialog
        wide
        kind="receipt"
        icon={ReceiptText}
        title={'Bill ' + receipt.number + ' saved'}
        close={nextSale}
      >
        <Receipt
          autoPrint
          onPrinted={nextSale}
          config={config}
          data={receipt.data}
          date={receipt.date}
          number={receipt.number}
          label=""
        >
          {cleanup && (
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await result(changeMethod(api.zenxposClearTempBill))
                  cart.refresh()
                  setCleanup(false)
                })
              }
            >
              Clear saved bill from cart
            </button>
          )}
          <button
            aria-label="Close and start next bill"
            disabled={busy || cleanup}
            onClick={nextSale}
          >
            <X size={16} />Close
          </button>
        </Receipt>
      </SaleDialog>
    )
  return (
    <>
      {question && <ConfirmSale question={question} close={() => ask(null)} />}
      {/* These load silently; only a failure is shown. */}
      {[cart, settings, staff, modes].map((q, i) =>
        q.error ? <Status key={i} query={q} /> : null
      )}
      {uncertain && (
        <p role="alert">
          Sale confirmation unavailable. Check the recent orders before
          retrying.
        </p>
      )}
      {pendingItem && (
        <SalespersonDialog staff={staff} initial={smId} close={() => setPendingItem(null)}
          select={id => {
            setSm(id)
            setPendingItem(null)
            add(pendingItem.item, pendingItem.weight, false, id)
          }} />
      )}
      {scaleItem && <WeightDialog settings={hardware.data} item={scaleItem.item} save={scaleItem.save} close={() => setScaleItem(null)} />}
      {stockError && (
        <SaleDialog kind="confirm" title="Insufficient Stock" close={() => setStockError(null)}>
          <Package className="billing-status-icon" />
          <strong>{stockError.name}</strong>
          <p>{stockError.message}</p>
          <div className="dialog-footer"><button className="primary" onClick={() => setStockError(null)}>Got it</button></div>
        </SaleDialog>
      )}
      {paying && (
        <PaymentDialog
          modes={methods}
          base={base}
          items={live.length}
          qty={Number(live.reduce((a, r) => a + Number(r.qty), 0).toFixed(3))}
          busy={busy}
          locked={busy || uncertain || !cart.data}
          blocked={!!invalid || !live.length || (askStaff && !smId)}
          uncertain={uncertain}
          confirm={checkout}
          close={() => {
            if (!busy) setPaying(false)
          }}
        />
      )}
      {reviewing && editingCharge && (
        <AdditionalChargesModal
          initialValue={charge}
          onSave={setCharge}
          close={() => setEditingCharge(false)}
        />
      )}
      {entry && <AmountEntry entry={entry} close={() => setEntry(null)} />}
      {variants && (
        <VariantPicker
          variants={variants}
          close={() => setVariants(null)}
          select={item => {
            setVariants(null)
            add(item)
          }}
        />
      )}
      {scan && <BarcodeScanner close={() => setScan(false)} onRead={barcode} />}
      {creating && (
        <BillingCustomerDialog search={customerTerm} close={() => create(false)}
          saved={(body, id) => {
            create(false)
            if (id) choose({ ...body, id })
            else {
              findCustomer(body.mobile)
              customers.refresh()
            }
          }} />
      )}
      {dialog && (
        <BillDialog
          config={config}
          kind={dialog}
          previous={lastBill}
          reset={reset}
          close={() => show('')}
          customer={customer}
        />
      )}
      {info && (
        <Modal
          wide
          icon={Array.isArray(info) ? Gift : Package}
          title={Array.isArray(info) ? 'Free Product Details' : 'Product Details'}
          close={() => inspect(null)}
        >
          <ProductInfo data={info} />
        </Modal>
      )}
      {help && (
        <HelpKeys panel={help} mappings={mappings} close={() => setHelp(null)} />
      )}
      {columns.error && (
        <div>
          Using default bill columns. <Status query={columns} />
        </div>
      )}
      {offers && (
        <BillBusterDialog
          offers={offers}
          busy={busy}
          apply={applyOffers}
          close={() => setOffers(null)}
        />
      )}
      <fieldset
        ref={billRef}
        className="sale-layout grid min-w-0 grid-cols-[minmax(0,73fr)_minmax(305px,27fr)] gap-1.5 h-[calc(100dvh-82px)] min-h-[520px] max-[851px]:grid-cols-1 max-[851px]:h-auto"
        disabled={
          blocked ||
          !!stockError ||
          !!scaleItem ||
          !!pendingItem ||
          editingCharge ||
          busy ||
          !!question ||
          paying ||
          !!entry ||
          !!offers ||
          scan ||
          creating ||
          !!dialog ||
          !!info ||
          !cart.data ||
          !settings.data ||
          uncertain
        }
      >
        <fieldset disabled={reviewing} className="sale-left @container relative flex min-h-0 min-w-0 flex-col gap-1.5">
          <div className="sale-search [&_form]:flex! [&_form]:flex-nowrap! [&_form]:gap-1.5! [&_form]:min-w-0 [&_form]:items-end [&_label]:flex-1 [&_input]:min-w-0 [&_input]:w-full grid grid-cols-[minmax(245px,2fr)_minmax(0,3fr)] gap-1.5 @max-[636px]:grid-cols-[minmax(175px,1fr)_minmax(0,1fr)] max-[851px]:grid-cols-2 max-[621px]:grid-cols-1 @max-[481px]:grid-cols-1 [&_label_span]:flex [&_label_span]:items-center [&_label_span]:gap-[7px] [&_label_span]:h-[18px] [&_label_span]:font-semibold [&_form_button]:bg-(--module-selected)! [&_form_button]:text-(--module-link)! [&_form_button]:font-semibold @max-[636px]:[&_form_button]:p-[7px]!">
            <form
              className="tools"
              onSubmit={(e) => {
                e.preventDefault()
                const input = e.currentTarget.elements.code
                barcode(input.value)
                input.value = ''
              }}
            >
              <label>
                <span>Scan barcode</span>
                <input
                  ref={barcodeInput}
                  name="code"
                  autoComplete="off"
                  required
                  placeholder="1234567890123"
                />
              </label>
              <button
                title="Add barcode"
                aria-label="Add barcode"
                type="submit"
              >
                <Barcode size={18} />
              </button>
              <button
                title="Camera scan"
                aria-label="Camera scan"
                type="button"
                onClick={() => setScan(true)}
              >
                <Camera size={18} />
              </button>
            </form>
            <div className="item-search">
              <label htmlFor="billing-product">
                <span><Search size={16} /> Item search</span>
              </label>
              <div
                className="item-search-anchor"
                onBlur={event => {
                  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setSearch('')
                }}
              >
                <input
                  id="billing-product"
                  type="search"
                  placeholder="Search by Item name/ Item Code"
                  name="product"
                  autoComplete="off"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setMatch(-1)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') return setSearch('')
                    const found = query.length >= 3 && Array.isArray(products.data) ? products.data : []
                    if (!found.length) return
                    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
                    if (step) {
                      event.preventDefault()
                      setMatch(match < 0 && step < 0 ? found.length - 1 : (match + step + found.length) % found.length)
                    } else if (event.key === 'Enter' && found[match]) {
                      event.preventDefault()
                      setSearch('')
                      add(found[match])
                    }
                  }}
                />
                {query.length >= 3 && (
                  <div className="matches">
                    {products.loading ? <p className="matches-note" role="status">Searching…</p> : <Status query={products} />}
                    {Array.isArray(products.data) && (
                      <ProductMatches
                        rows={products.data}
                        active={match}
                        select={item => {
                          setSearch('')
                          add(item)
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="cart-panel retail-panel flex flex-1 flex-col min-h-0 overflow-hidden rounded-[10px]! max-[851px]:min-h-[300px] max-[851px]:max-h-[55dvh] max-[851px]:flex-auto">
            <BillItems
              rows={rows}
              config={columns.data}
              grid={grid}
              selected={selected?.key}
              choose={select}
              canPrice={canPrice}
              save={saveField}
              details={details}
            />
            {selected && (
              <div className="active-line flex items-center justify-between gap-2 py-[7px] px-2.5 [border-top:var(--line)] [&>strong]:truncate [&>strong]:min-w-0 [&>strong]:text-[13px] @max-[636px]:[&>strong]:hidden [&_.tools]:gap-[5px]! [&_.tools]:shrink-0 [&_.tools]:max-w-full [&_button]:font-semibold @max-[481px]:[&_.tools]:flex-nowrap! @max-[481px]:[&_.tools]:overflow-auto @max-[481px]:[&_button]:whitespace-nowrap">
                <strong>{selected.productFullName}</strong>
                {itemActions(selected)}
              </div>
            )}
            <div className="cart-stats flex items-center flex-wrap gap-1.5 text-[13px] py-[7px] px-2.5 [border-top:var(--line)] bg-(--input-bg) [&_b]:pl-1 @max-[481px]:text-xs @max-[481px]:gap-[5px] [&>button]:min-h-[30px]! [&>button]:px-[9px]! [&>button]:py-[5px]! [&>button]:text-xs! [&>button]:rounded-[7px]!">
              <span>
                Total Items <b>{live.length}</b>
              </span>
              <span>
                Total Qty{' '}
                <b>
                  {Number(
                    live.reduce((a, r) => a + Number(r.qty), 0).toFixed(3)
                  )}
                </b>
              </span>
              <div className="view-select ml-auto flex items-center gap-0.5 [&_button[aria-pressed=true]]:[background:var(--action)]! [&_button[aria-pressed=true]]:text-white!">
                <button aria-pressed={!grid} onClick={() => switchView(false)}>
                  Table
                </button>
                <button aria-pressed={grid} onClick={() => switchView(true)}>
                  Grid
                </button>
              </div>
              <button
                data-action="clear"
                disabled={!rows.length}
                onClick={() =>
                  confirmAction(
                    'Clear bill',
                    'Remove all items from this bill?',
                    () =>
                      run(async () => {
                        await result(changeMethod(api.zenxposClearTempBill))
                        reset()
                      })
                  )
                }
              >
                Clear bill
              </button>
            </div>
          </div>
          <div className="tools bill-actions gap-1.5! [&_button]:flex-auto [&_button]:font-semibold [&_button]:text-[13px]! [&_button]:p-2! @max-[636px]:[&_button]:p-1.5! @max-[636px]:[&_button]:text-xs! max-[621px]:grid! max-[621px]:grid-cols-3">
            {[
              ['Hold', 'hold', !live.length],
              ['Recall', 'recall', !!rows.length],
              ['Reprint', 'reprint'],
              ['Cancel bill', 'cancel'],
              ...(Number(allowRefund) ? [['Refund', 'refund']] : []),
            ].map(([title, key, disabled]) => (
              <button
                key={key}
                data-action={key}
                disabled={disabled}
                onClick={() => show(title)}
              >
                {key === 'hold' ? 'Suspend/Hold' : title}
              </button>
            ))}
            <button
              disabled={!live.length}
              onClick={() =>
                run(async () =>
                  inspect(
                    await result(getMethod(api.zenxposGetFreeProductDetails))
                  )
                )
              }
            >
              Free products
            </button>
          </div>
        </fieldset>
        <section className="sale-right retail-panel flex min-h-0 min-w-0 flex-col">
          <div className="sale-scroll p-2 overflow-auto flex-1">
            {lastBill?.number && (
              <button className="last-bill flex items-center gap-[7px] w-full mb-3 text-[13px]! justify-center" onClick={() => show('Reprint')}>
                <ReceiptText size={16} />
                Last bill #{lastBill.number} · {money(lastBill.total)}
              </button>
            )}
            <button className="review-toggle" disabled={!live.length} onClick={toggleReview}>
              {reviewing ? 'Add/Modify Products' : 'Proceed to Check out'}
            </button>
            {reviewing && busterApplied && (
              <div className="buster-applied" role="status">
                Bill Buster Applied Successfully
                <button
                  type="button"
                  aria-label="Free product details"
                  disabled={busy}
                  onClick={() =>
                    run(async () =>
                      inspect(await result(getMethod(api.zenxposGetFreeProductDetails)))
                    )
                  }
                >
                  <Info size={15} />
                </button>
              </div>
            )}
            <fieldset className="billing-options" disabled={!reviewing}>
              <div className="customer-title flex items-center justify-between gap-2 mb-2.5 [&_h3]:flex [&_h3]:items-center [&_h3]:gap-[7px] [&_button]:min-h-[30px]! [&_button]:px-[9px]! [&_button]:py-[5px]! [&_button]:text-xs! [&_button]:rounded-[7px]!">
                <h3>
                  <UserPlus size={17} />
                  Customer
                </h3>{' '}
                {!customer && canCreate && (
                  <button onClick={() => create(true)}>Add customer</button>
                )}
                {customer && (
                  <button onClick={() => choose(null)}>Remove customer</button>
                )}
              </div>
              <div className="customer-search">
                {customer ? (
                  <b>{customer.customerName} {customer.mobile}</b>
                ) : (
                  <input
                    type="search"
                    aria-label="Customer mobile or name"
                    name="mobile"
                    placeholder="Search by Customer mobile / name"
                    value={customerText}
                    onChange={event => findCustomer(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === 'Escape') findCustomer('')
                    }}
                  />
                )}
                <Status query={customers} />
                {!customer && customers.data && (
                  <div className="customer-matches">
                    {customers.data.customers?.map(person => (
                      <button key={person.id} onClick={() => choose(person)}>
                        <span>{person.customerName?.charAt(0).toUpperCase()}</span>
                        <strong>{person.customerName}<small>{person.mobile}</small></strong>
                      </button>
                    ))}
                    {!customers.data.customers?.length && (canCreate
                      ? <button onClick={() => create(true)}>Add new customer</button>
                      : <p>No customers found</p>)}
                  </div>
                )}
              </div>
              <div className="sale-fields flex items-end gap-2 my-1.5 [&_label]:flex-1 [&_:is(input,select)]:w-full [&_:is(input,select)]:min-w-0 [&_button]:flex [&_button]:items-center [&_button]:gap-[7px] [&_button]:justify-center [&_button]:flex-1 [&_button]:font-semibold [&_button]:text-[13px]! [&_button]:text-(--module-link)! [&_button]:py-[5px]! [&_button]:px-2! [&_button]:min-h-[34px]!">
                {askStaff && (
                  <label>
                    Salesperson
                    <select value={smId} onChange={(e) => setSm(e.target.value)}>
                      <option value="">Select</option>
                      {staff.data?.salesMans?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.smName}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  onClick={() => setEditingCharge(true)}
                >
                  <Plus size={15} /> Additional Charge
                </button>
              </div>
              <div className="tools sale-offers gap-1.5! [&_button]:min-h-[30px]! [&_button]:px-[9px]! [&_button]:py-[5px]! [&_button]:text-xs! [&_button]:rounded-[7px]!">
                {' '}
                {live.length > 0 && (
                  <button
                    type="button"
                    onClick={() => checkOffers()}
                  >
                    Bill Buster
                  </button>
                )}{' '}
                {!!Number(allowDiscount) && !customer &&
                  live.some((r) => Number(r.allowDiscount)) && (
                    <>
                      <button onClick={() => applyDiscount()}>
                        Bill discount
                      </button>
                      <button
                        onClick={() =>
                          run(async () => {
                            await result(
                              changeMethod(api.zenxposClearManualDiscount)
                            )
                            setBusterApplied(false)
                            refresh()
                          })
                        }
                      >
                        Clear discount
                      </button>
                    </>
                  )}
              </div>
            </fieldset>
            <h3 className="summary-title [border-top:var(--line)] pt-1.5 my-1.5">Bill Summary</h3>
            <div className="summary-lines grid gap-1 text-[13px] tabular-nums [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:gap-2 [&_span]:text-(--muted-color)">
              {[
                ['Subtotal', subtotal],
                ['Discount', discount],
                ['GST Amount', gst],
                ['Round-off Value', round],
                ...(Number(charge) ? [['Additional charge', charge]] : []),
              ].map(([title, value]) => (
                <div key={title}>
                  <span>{title}{title === 'Additional charge' && (
                    <button className="remove-charge" aria-label="Remove charge from summary" onClick={() => setCharge('')}><X size={14} /></button>
                  )}</span>
                  <b>{money(value)}</b>
                </div>
              ))}
            </div>
          </div>
          <div className="checkout-footer grid gap-1.5 p-2.5 [border-top:var(--line)] [&_button]:flex [&_button]:items-center [&_button]:justify-center [&_button]:gap-[7px] [&_button]:p-[5px]!">
            <div className="payable flex items-center justify-between gap-2 bg-(--module-selected) px-3 py-[9px] rounded-[10px] text-sm font-semibold [&_strong]:text-[21px] [&_strong]:wrap-anywhere">
              <span>Amount Payable</span>
              <strong>{money(total)}</strong>
            </div>
            <button
              className="primary checkout min-h-[46px]! text-base! font-bold"
              onClick={() => setPaying(true)}
              disabled={!reviewing || !live.length || !(total > 0) || (askStaff && !smId)}
            >
              <ShoppingCart size={18} />
              Checkout
            </button>
            <button
              type="button"
              className="retail-button min-h-8! text-[13px]!"
              disabled={reviewing}
              onClick={openHelp}
            >
              <Keyboard size={16} /> Help &amp; Shortcuts (F2)
            </button>
          </div>
        </section>
      </fieldset>
    </>
  )
}

function ProductInfo({ data }) {
  if (Array.isArray(data))
    return (
      <Table
        rows={data}
        columns={{
          freeProductName: 'Product',
          freeProductEanCode: 'EAN',
          freeVariantName: 'Variant',
          freeQty: 'Free qty',
        }}
      />
    )
  const labels = {
    categoryName: 'Category',
    subCategoryName: 'Sub Category',
    brandName: 'Brand',
    unitTypeName: 'Unit Type',
    packSize: 'Pack Size',
    hsnCode: 'HSN',
    taxPercent: 'Tax %',
    gstPercentage: 'GST %',
    variantCode: 'Variant Code',
    priority: 'Priority',
    eanCode: 'EAN Code',
    sizeName: 'Size',
    colourName: 'Colour',
  }
  const fields = Object.entries(labels).filter(
    ([key]) => data[key] != null && data[key] !== ''
  )
  const flags = Object.keys(data).filter(
    (k) => k.startsWith('allow') && data[k] != null
  )
  return (
    <div className="product-info [&_dl]:grid [&_dl]:grid-cols-[repeat(auto-fit,minmax(165px,1fr))] [&_dl]:gap-2 [&_dl_div]:bg-(--input-bg) [&_dl_div]:rounded-[7px] [&_dl_div]:p-2 [&_dl_div]:wrap-anywhere [&_dt]:text-xs [&_dt]:text-(--muted-color) [&_dt]:capitalize [&_dd]:font-semibold [&_dd]:text-sm">
      <h3 className="product-ident"><Barcode size={18} />
        {data.productFullName || data.productName}{' '}
        {data.productCode && <small>· {data.productCode}</small>}
      </h3>
      <div className="price-strip grid grid-cols-3 bg-(--module-selected) mt-2 p-4 rounded-[10px] text-[13px] [&_strong]:block [&_strong]:text-[17px] [&_strong]:wrap-anywhere max-[601px]:gap-[5px] max-[601px]:p-2 max-[601px]:[&_strong]:text-sm">
        {[
          ['MRP', data.mrp],
          ['Sale Price', data.salePrice],
          [
            'In Stock (QOH)',
            data.qoh ?? data.stockQty ?? data.variantQty ?? data.stock,
          ],
        ].map(([label, value], i) => (
          <div key={label}>
            {i === 2 ? <Package size={17} /> : <Banknote size={17} />} {label}
            <strong>
              {value == null ? '—' : i === 2 ? value : money(value)}
            </strong>
          </div>
        ))}
      </div>
      {!!fields.length && (
        <>
          <h4>Product Information</h4>
          <dl>
            {fields.map(([key, name]) => (
              <div key={key}>
                <dt>{name}</dt>
                <dd>{String(data[key])}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {!!flags.length && (
        <>
          <h4>Product Controls</h4>
          <dl>
            {flags.map((k) => (
              <div key={k}>
                <dt>{k.replace(/([A-Z])/g, ' $1')}</dt>
                <dd>{Number(data[k]) ? 'Yes' : 'No'}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  )
}
