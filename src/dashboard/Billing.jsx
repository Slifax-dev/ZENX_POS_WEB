import {
  Barcode,
  Camera,
  Search,
  ShoppingCart,
  Keyboard,
  UserPlus,
  Plus,
  Wallet,
  Banknote,
  CreditCard,
  Smartphone,
  ReceiptText,
} from 'lucide-react'
import { AmountEntry, SaleDialog } from './SaleDialog'
import './Billing.css'
import BarcodeScanner from '../components/BarcodeScanner'
import CustomerFormScreen from '../screens/CustomerFormScreen'
import { actions, shortcut } from './billingPreferences'
import { SaleDialog as Modal, ConfirmSale } from './SaleDialog'
import { BillItems } from './BillItems'
import { billBusterChoices } from './billBuster'
import { useState, useRef, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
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
import { quote, discountBody } from './tenders'
import { BillDialog } from './BillDialog'
import { Receipt } from './Receipt'
import { openAfterSale } from './printer'
import { getMethod } from '../api/axiosInstance'
import { readScale } from './scale'
import { Table, Status } from './Tables'

export function Billing({ pages }) {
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
  if (incomplete) return <Status query={incomplete} />
  if (
    closed(current.data?.dayClosed) ||
    !closed(yesterday.data?.dayClosed) ||
    pending.data?.pendingDates?.length
  )
    return (
      <>
        <p>
          {closed(current.data?.dayClosed)
            ? 'Today is closed.'
            : 'Close pending business days before billing.'}
        </p>
        {closePage && (
          <Link
            className="link"
            to={closePage.path}
            state={{
              initialDate: closed(current.data?.dayClosed)
                ? displayDate(today())
                : pending.data?.pendingDates?.[0] ||
                  format(subDays(businessToday(), 1), 'dd-MM-yyyy'),
            }}
          >
            Day Close
          </Link>
        )}
      </>
    )
  return <Sale canCreate={pages.some((p) => p.name === 'CustomerScreen')} />
}
const idOf = (m) => m.paymentModeId ?? m.id
function Sale({ canCreate }) {
  const { allowRefund, allowDiscount, allowPriceOverride } = useSelector(
    (s) => s.roleAccess
  )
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
  const [matches, setMatches] = useState(null)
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
      else await result(changeMethod(api.zenxposClearManualDiscount))
      setCustomer(r)
      findCustomer('')
      refresh()
    })
  }
  function barcode(code) {
    setScan(false)
    const text = String(code).trim()
    if (!text) return
    setSearch(null)
    setMatches(null)
    run(async () => {
      const found = await result(
        postMethod(api.zenxposSearchEANCode, { searchStr: text })
      )
      if (!Array.isArray(found) || !found.length)
        throw Error('Barcode not found')
      if (found.length === 1) await add(found[0], undefined, true)
      else setMatches(found)
    })
  }
  const [dialog, show] = useState('')
  const [info, inspect] = useState(null)
  const [parts, split] = useState([])
  const [tender, pay] = useState('')
  const [charge, setCharge] = useState('')
  function resetPayment() {
    split([])
    pay('')
    setCharge('')
    setPayment(null)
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
  const [customer, setCustomer] = useState(null)
  const [customerText, findCustomer] = useState('')
  const [smId, setSm] = useState('')
  const [search, setSearch] = useState(null)
  const [payment, setPayment] = useState(null)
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
  const customers = useData(customerText && api.zenxposGetCustomers, {
    ...active,
    customerType: '',
    searchStr: customerText,
  })
  const products = useData(search?.url, { searchStr: search?.text })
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
  const preferred = payment ?? String(settings.data?.paymentModeId ?? '')
  const mode = methods.find((m) => String(idOf(m)) === preferred)
  const subtotal =
    d.subTotal != null
      ? Number(d.subTotal)
      : live.reduce((n, r) => n + Number(r.qty) * Number(r.salePrice), 0)
  const discount = Number(
    d.totalDiscount ??
      live.reduce((sum, r) => sum + Number(r.discountAmount || 0), 0)
  )
  const base = Number((subtotal - discount + Number(charge)).toFixed(2))
  const extra = parts.map((p) => ({
    ...p,
    mode: methods.find((m) => String(idOf(m)) === p.id),
  }))
  const {
    round,
    total,
    payments,
    due,
    change: cashChange,
    error,
  } = quote(base, mode, extra, tender)
  const invalid =
    error ||
    !/^(?:\d+)?(?:\.\d{1,2})?$/.test(charge) ||
    Number(charge) < 0 ||
    !Number.isFinite(base)
  const refresh = () => {
    setMatches(null)
    split([])
    pay('')
    cart.refresh()
    setSearch(null)
  }
  async function update(url, body) {
    await result(postMethod(url, body))
    if (body?.variantId) select(keyOf(body))
    refresh()
  }
  function change(url, body) {
    run(() => update(url, body))
  }
  function add(r, weight, inside = false) {
    if (askStaff && !smId) return toast.error('Select a salesperson')
    if (
      weight == null &&
      (Number(settings.data?.askQtyWhileAddingItems) ||
        Number(r.allowWeighingScale))
    )
      return enter('Quantity', 1, (q) => add(r, q), {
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
      smId,
    })
  }
  function weigh(apply) {
    run(async () => {
      const q = await readScale(() =>
        result(getMethod(api.zenxposGetHardwareSettings))
      )
      confirmAction('Scale reading', 'Use ' + q + ' kg?', () =>
        run(() => apply(q))
      )
    })
  }
  function checkout() {
    if (
      invalid ||
      !mode ||
      !Number(idOf(mode)) ||
      !live.length ||
      !Number.isFinite(total) ||
      total <= 0 ||
      uncertain
    )
      return
    run(async () => {
      for (const method of [mode, ...extra.map((p) => p.mode)]) {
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
        gst: Number(d.totalGst || 0),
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
                gstAmount: d.totalGst,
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
        cashChange,
        number: saved?.billNo,
        total,
        method: mode.paymentMode,
        rows: live,
      })
      setSearch(null)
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
  const [help, setHelp] = useState(false)
  useEffect(() => {
    if (
      question ||
      paying ||
      entry ||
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
        if (e.key === 'Escape') setHelp(false)
        return
      }
      const action = shortcut(
        e,
        Array.isArray(mappings.data) ? mappings.data : []
      )
      if (!action || billRef.current?.disabled) return
      e.preventDefault()
      if (action === 'help') return setHelp(true)
      const target = billRef.current
      const button = target?.querySelector('[data-action="' + action + '"]')
      if (button && !button.disabled) button.click()
      else toast.info('Action unavailable for this bill or item')
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [
    question,
    paying,
    entry,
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
  function itemActions(r) {
    const voided = !!Number(r.voidFlag)
    return (
      <div className="tools" data-line={voided ? 'void' : 'active'}>
        {!voided && (
          <>
            <button
              data-action="qty"
              onClick={() =>
                enter('Quantity', r.qty, (q) => saveField(r, 'qty', q), {
                  whole: !Number(r.allowDecimals),
                })
              }
            >
              Qty
            </button>
            {canPrice(r) && (
              <button
                data-action="price"
                onClick={() =>
                  enter('Sale price', r.salePrice, (p) =>
                    saveField(r, 'salePrice', p)
                  )
                }
              >
                Price
              </button>
            )}
            {!!Number(r.allowDecimals) && !!Number(r.allowWeighingScale) && (
              <button
                onClick={() =>
                  weigh((qty) =>
                    update(api.zenxposUpdateTempProductQty, {
                      productId: r.productId,
                      variantId: r.variantId,
                      qty,
                    })
                  )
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
        title={'Bill ' + receipt.number + ' saved'}
        close={nextSale}
      >
        <Receipt
          config={config}
          data={receipt.data}
          date={receipt.date}
          number={receipt.number}
          label=""
        />
        {receipt.cashChange > 0 && <b>Change {money(receipt.cashChange)}</b>}
        <div className="tools">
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
            className="primary"
            disabled={busy || cleanup}
            onClick={nextSale}
          >
            Next bill
          </button>
        </div>
      </SaleDialog>
    )
  return (
    <>
      {question && <ConfirmSale question={question} close={() => ask(null)} />}
      {[cart, settings, staff, modes].map((q, i) => (
        <Status key={i} query={q} />
      ))}
      {uncertain && (
        <p role="alert">
          Sale confirmation unavailable. Check the recent orders before
          retrying.
        </p>
      )}
      {paying && (
        <SaleDialog
          title="Checkout"
          kind="payment"
          close={() => {
            if (!busy) setPaying(false)
          }}
        >
          <div className="payable">
            <span>Bill amount · {live.length} items</span>
            <strong>{money(total)}</strong>
          </div>
          <fieldset disabled={busy || uncertain || !cart.data}>
            <h4>Payment mode</h4>
            <div className="mode-buttons">
              {methods.map((m) => {
                const Icon = /cash$/i.test(m.paymentMode)
                  ? Banknote
                  : /upi/i.test(m.paymentMode)
                  ? Smartphone
                  : /card/i.test(m.paymentMode)
                  ? CreditCard
                  : Wallet
                return (
                  <button
                    key={idOf(m)}
                    aria-pressed={m === mode}
                    onClick={() => setPayment(String(idOf(m)))}
                  >
                    <Icon size={18} />
                    {m.paymentMode}
                  </button>
                )
              })}
            </div>
            <div className="tools tender-form">
              <label>
                Amount tendered · {mode?.paymentMode || 'Select payment mode'}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={tender}
                  placeholder={due.toFixed(2)}
                  onChange={(e) => pay(e.target.value)}
                />
              </label>
              {parts.map((p, i) => {
                const update = (value) =>
                  split(
                    parts.map((row, j) =>
                      i === j ? { ...row, ...value } : row
                    )
                  )
                return (
                  <div key={i} className="tools">
                    <label>
                      Split mode
                      <select
                        value={p.id}
                        onChange={(e) => update({ id: e.target.value })}
                      >
                        <option value="">Select</option>
                        {methods.map((m) => (
                          <option key={idOf(m)} value={idOf(m)}>
                            {m.paymentMode}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Amount
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={p.amount}
                        onChange={(e) => update({ amount: e.target.value })}
                      />
                    </label>
                    <button
                      onClick={() => split(parts.filter((_, j) => i !== j))}
                    >
                      Remove split
                    </button>
                  </div>
                )
              })}
              <button
                disabled={parts.length + 1 >= methods.length || !live.length}
                onClick={() => split([...parts, { id: '', amount: '' }])}
              >
                Split payment
              </button>
              <div className="payment-summary">
                <span>
                  Tendered{' '}
                  <b>
                    {money(
                      payments.reduce((n, p) => n + Number(p.amount || 0), 0)
                    )}
                  </b>
                </span>
                <span>
                  Due{' '}
                  <b>
                    {money(
                      Math.max(0, due - Number(tender === '' ? due : tender))
                    )}
                  </b>
                </span>
                <span>
                  Change <b>{money(cashChange)}</b>
                </span>
              </div>
              {invalid && (
                <span role="alert">{error || 'Invalid charges'}</span>
              )}
              <div className="dialog-footer">
                <button onClick={() => setPaying(false)}>Cancel</button>
                <button
                  className="primary"
                  disabled={
                    !!invalid ||
                    !mode ||
                    !live.length ||
                    !(total > 0) ||
                    (askStaff && !smId)
                  }
                  onClick={checkout}
                >
                  Save bill
                </button>
              </div>
            </div>
          </fieldset>
          {uncertain && (
            <p role="alert">Check recent orders before retrying.</p>
          )}
        </SaleDialog>
      )}
      {entry && <AmountEntry entry={entry} close={() => setEntry(null)} />}
      {scan && <BarcodeScanner close={() => setScan(false)} onRead={barcode} />}
      {creating && (
        <Modal
          wide
          kind="customer"
          title="New customer"
          close={() => create(false)}
        >
          <CustomerFormScreen
            onClose={() => create(false)}
            onSuccess={() => {
              create(false)
              customers.refresh()
            }}
          />
        </Modal>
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
          title={Array.isArray(info) ? 'Free products' : 'Product Details'}
          close={() => inspect(null)}
        >
          <ProductInfo data={info} />
        </Modal>
      )}
      {help && (
        <Modal wide title="Billing shortcuts" close={() => setHelp(false)}>
          <p>
            Select a product to use its shortcuts. The last active item is
            selected by default.
          </p>
          <Status query={mappings} />
          <Table
            columns={{
              shortKey: 'Key',
              keyName: 'Action',
              availability: 'Availability',
            }}
            rows={(Array.isArray(mappings.data) ? mappings.data : [])
              .filter((m) => m.shortKey)
              .map((m) => ({
                ...m,
                availability: Object.hasOwn(actions, m.keyName)
                  ? 'Web billing'
                  : 'POS device',
              }))}
          />
        </Modal>
      )}
      {columns.error && (
        <div>
          Using default bill columns. <Status query={columns} />
        </div>
      )}
      {offers && (
        <Modal title="Apply Bill Buster" close={() => setOffers(null)}>
          <div className="grid gap-2">
            {offers.map(({ label, body, product }, index) => (
              <button
                key={index}
                type="button"
                className="retail-button"
                onClick={() =>
                  run(async () => {
                    await result(
                      postMethod(
                        product
                          ? api.zenxposApplyBillBuster
                          : api.zenxposUpdateManualDiscount,
                        body
                      )
                    )
                    setOffers(null)
                    refresh()
                  })
                }
              >
                {label}
              </button>
            ))}
          </div>
        </Modal>
      )}
      <fieldset
        ref={billRef}
        className="sale-layout"
        disabled={
          busy ||
          !!question ||
          paying ||
          !!entry ||
          !!offers ||
          scan ||
          creating ||
          !!dialog ||
          !!info ||
          help ||
          !cart.data ||
          !settings.data ||
          uncertain
        }
      >
        <section className="sale-left">
          <div className="sale-search">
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
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const text = e.currentTarget.elements.product.value.trim()
                if (!text) return

                setMatches(null)
                setSearch({ text, url: api.zenxposSearchProducts })
              }}
            >
              <label>
                <span>
                  <Search size={16} /> Item search
                </span>
                <input
                  placeholder="Search by item name / item code"
                  required
                  name="product"
                  minLength={3}
                />
              </label>
              <button>Search</button>
            </form>
          </div>
          <Status query={products} />
          {(matches || products.data) && (
            <div className="matches retail-panel">
              <button
                className="float-right"
                onClick={() => {
                  setSearch(null)
                  setMatches(null)
                }}
              >
                Close results
              </button>
              <Table
                rows={(matches || products.data).map((r) => ({
                  ...r,
                  name: r.productFullName || r.productName,
                }))}
                columns={{
                  name: 'Product',
                  variantCode: 'Variant',
                  eanCode: 'EAN',
                  salePrice: 'Price',
                }}
                actions={(r) => (
                  <>
                    <button onClick={() => add(r)}>Add</button>
                    <button onClick={() => details(r)}>Details</button>
                    {!!Number(r.allowWeighingScale) &&
                      !!Number(r.allowDecimals) && (
                        <button onClick={() => weigh((q) => add(r, q, true))}>
                          Weigh
                        </button>
                      )}
                  </>
                )}
              />
            </div>
          )}
          <div className="cart-panel retail-panel">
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
              <div className="active-line">
                <strong>{selected.productFullName}</strong>
                {itemActions(selected)}
              </div>
            )}
            <div className="cart-stats">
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
              <div className="view-select">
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
          <div className="tools bill-actions">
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
                {title}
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
        </section>
        <section className="sale-right retail-panel">
          <div className="sale-scroll">
            {lastBill?.number && (
              <button className="last-bill" onClick={() => show('Reprint')}>
                <ReceiptText size={16} />
                Last bill #{lastBill.number} · {money(lastBill.total)}
              </button>
            )}
            <div className="customer-title">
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
                <b>{customer.customerName}</b>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    findCustomer(e.currentTarget.elements.mobile.value.trim())
                  }}
                >
                  <label>
                    <span className="sr-only">Customer mobile or name</span>
                    <input
                      name="mobile"
                      placeholder="Search by mobile / name"
                      minLength="3"
                      required
                    />
                  </label>
                  <button>Find</button>
                </form>
              )}
              <Status query={customers} />
              {!customer && customers.data && (
                <Table
                  rows={customers.data.customers}
                  columns={{ customerName: 'Customer', mobile: 'Mobile' }}
                  actions={(r) => (
                    <button
                      onClick={() => {
                        choose(r)
                      }}
                    >
                      Select
                    </button>
                  )}
                />
              )}
            </div>
            <div className="sale-fields">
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
                onClick={() =>
                  enter(
                    'Additional charge',
                    charge || 0,
                    (v) => setCharge(String(v)),
                    { zero: true }
                  )
                }
              >
                <Plus size={15} /> Additional charge
                {Number(charge) > 0 ? ' · ' + money(charge) : ''}
              </button>
            </div>
            <div className="tools sale-offers">
              {' '}
              {!!Number(allowDiscount) && live.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    run(async () => {
                      const schemes = await result(
                        postMethod(api.zenxposGetApplicableBillBuster, {
                          totalAmount: total,
                        })
                      )
                      const choices = billBusterChoices(schemes)
                      if (!choices.length)
                        return toast.info('No Bill Buster offers for this bill')
                      setOffers(choices)
                    })
                  }
                >
                  Bill Buster
                </button>
              )}{' '}
              {!!Number(allowDiscount) &&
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
                          refresh()
                        })
                      }
                    >
                      Clear discount
                    </button>
                  </>
                )}
            </div>
            <h3 className="summary-title">Bill Summary</h3>
            <div className="summary-lines">
              {[
                ['Subtotal', subtotal],
                ['Discount', discount],
                ['GST Amount', d.totalGst],
                ['Round-off Value', round],
                ...(Number(charge) ? [['Additional charge', charge]] : []),
              ].map(([title, value]) => (
                <div key={title}>
                  <span>{title}</span>
                  <b>{money(value)}</b>
                </div>
              ))}
            </div>
          </div>
          <div className="checkout-footer">
            <div className="payable">
              <span>Total payable</span>
              <strong>{money(total)}</strong>
            </div>
            <button
              className="primary checkout"
              onClick={() => setPaying(true)}
              disabled={!live.length || !(total > 0) || (askStaff && !smId)}
            >
              <ShoppingCart size={18} />
              Checkout
            </button>
            <button
              type="button"
              className="retail-button"
              onClick={() => setHelp(true)}
            >
              <Keyboard size={16} /> Help &amp; Shortcuts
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
    <div className="product-info">
      <h3>
        {data.productFullName || data.productName}{' '}
        {data.productCode && <small>· {data.productCode}</small>}
      </h3>
      <div className="price-strip">
        {[
          ['MRP', data.mrp],
          ['Sale Price', data.salePrice],
          [
            'In Stock (QOH)',
            data.qoh ?? data.stockQty ?? data.variantQty ?? data.stock,
          ],
        ].map(([label, value], i) => (
          <div key={label}>
            {label}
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
