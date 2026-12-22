import { useState } from 'react'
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
import { isCashPaymentMode, getCashRoundOff } from './paymentRounding'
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
  return <Sale />
}
const idOf = (m) => m.paymentModeId ?? m.id
function Sale() {
  const { allowDiscount, allowPriceOverride } = useSelector((s) => s.roleAccess)
  const [customer, setCustomer] = useState(null)
  const [customerText, findCustomer] = useState('')
  const [smId, setSm] = useState('')
  const [search, setSearch] = useState(null)
  const [payment, setPayment] = useState('')
  const [receipt, setReceipt] = useState(null)
  const [cleanup, setCleanup] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const cart = useData(api.zenxposGetTempBillItems)
  const settings = useData(api.zenxposGetBillingSettings)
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
    ...r,
    salePrice:
      Number(r.priceOverride) ||
      Number(r.salePrice) ||
      Number(r.sale_price) ||
      0,
  }))
  const live = rows.filter((r) => !Number(r.voidFlag))
  const methods = modes.data?.paymentModes || []
  const mode = methods.find((m) => String(idOf(m)) === payment)
  const subtotal =
    Number(d.subTotal) ||
    live.reduce((n, r) => n + Number(r.qty) * Number(r.salePrice), 0)
  const discount = Number(d.totalDiscount || 0)
  const base = Number((subtotal - discount).toFixed(2))
  const round = getCashRoundOff(base, isCashPaymentMode(mode))
  const total = Number((base + round).toFixed(2))
  const refresh = () => {
    cart.refresh()
    setSearch(null)
  }
  function change(url, body) {
    run(async () => {
      await result(postMethod(url, body))
      refresh()
    })
  }
  function add(r) {
    if (askStaff && !smId) return toast.error('Select a salesperson')
    const qty = Number(settings.data?.askQtyWhileAddingItems)
      ? Number(prompt('Quantity', '1'))
      : 1
    if (
      !Number.isFinite(qty) ||
      qty <= 0 ||
      (!Number(r.allowDecimals) && !Number.isInteger(qty))
    )
      return toast.error('Invalid quantity')
    change(api.zenxposAddProductToTemp, {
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
  function checkout() {
    if (
      !mode ||
      !Number(idOf(mode)) ||
      !live.length ||
      !Number.isFinite(total) ||
      total <= 0 ||
      uncertain ||
      !confirm(
        'Save bill for ' + money(total) + ' via ' + mode.paymentMode + '?'
      )
    )
      return
    run(async () => {
      const label = String(mode.paymentMode).toLowerCase().replace(/\s/g, '')
      const gateway = ['cashfree', 'pinelabs'].find((k) => label.includes(k))
      if (gateway)
        await result(postMethod(api.zenxposInitializeIntegration(gateway), {}))
      const body = {
        customerId: customer?.id || '',
        smId,
        subTotal: Number(subtotal.toFixed(2)),
        discount,
        gst: Number(d.totalGst || 0),
        roundOffValue: round,
        additionalCharges: 0,
        total,
        billMode: 1,
        paymentModes: [
          { paymentModeId: Number(idOf(mode)), amount: total, cashChange: 0 },
        ],
      }
      let saved
      try {
        saved = await result(postMethod(api.zenxposSaveBill, body))
      } catch (e) {
        if (e.isAxiosError && (!e.response || e.response.status >= 500))
          setUncertain(true)
        throw e
      }
      setReceipt({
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
  if (receipt)
    return (
      <>
        <h3>Bill {receipt.number} saved</h3>
        <Table
          rows={receipt.rows}
          columns={{
            productFullName: 'Product',
            qty: 'Quantity',
            salePrice: 'Price',
          }}
        />
        <b>
          {receipt.method} · {money(receipt.total)}
        </b>
        <div className="tools">
          <button onClick={() => window.print()}>Print</button>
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
            disabled={busy || cleanup}
            onClick={() => {
              setReceipt(null)
              setCustomer(null)
              setPayment('')
              setSm('')
              findCustomer('')
            }}
          >
            Next bill
          </button>
        </div>
      </>
    )
  return (
    <>
      {[cart, settings, staff, modes].map((q, i) => (
        <Status key={i} query={q} />
      ))}
      {uncertain && (
        <p role="alert">
          Sale confirmation unavailable. Check the recent orders before
          retrying.
        </p>
      )}
      <fieldset
        className="min-w-0 space-y-4"
        disabled={busy || !cart.data || !settings.data || uncertain}
      >
        <div className="tools">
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
                Customer mobile
                <input name="mobile" minLength="3" required />
              </label>
              <button>Find</button>
            </form>
          )}
          {customer && !live.length && (
            <button onClick={() => setCustomer(null)}>Remove customer</button>
          )}
        </div>
        <Status query={customers} />
        {!customer && customers.data && (
          <Table
            rows={customers.data.customers}
            columns={{ customerName: 'Customer', mobile: 'Mobile' }}
            actions={(r) => (
              <button
                onClick={() => {
                  setCustomer(r)
                  findCustomer('')
                }}
              >
                Select
              </button>
            )}
          />
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const text = e.currentTarget.elements.product.value.trim()
            if (text)
              setSearch({
                text,
                url:
                  e.nativeEvent.submitter?.value === 'ean'
                    ? api.zenxposSearchEANCode
                    : api.zenxposSearchProducts,
              })
          }}
        >
          <label>
            Product name or code
            <input required name="product" minLength={3} />
          </label>
          <button>Search</button>
          <button value="ean">Find barcode</button>
        </form>
        <Status query={products} />
        {products.data && (
          <Table
            rows={products.data.map((r) => ({
              ...r,
              name: r.productFullName || r.productName,
            }))}
            columns={{
              name: 'Product',
              variantCode: 'Variant',
              eanCode: 'EAN',
              salePrice: 'Price',
            }}
            actions={(r) => <button onClick={() => add(r)}>Add</button>}
          />
        )}
        <h3>Current bill</h3>
        <Table
          rows={rows}
          columns={{
            productFullName: 'Product',
            variantCode: 'Variant',
            qty: 'Quantity',
            salePrice: 'Price',
            discountAmount: 'Discount',
          }}
          actions={(r) => {
            const id = { productId: r.productId, variantId: r.variantId }
            const voided = Number(r.voidFlag) === 1
            return (
              <div className="tools">
                {!voided && (
                  <>
                    <button
                      onClick={() => {
                        const qty = Number(prompt('Quantity', r.qty))
                        if (
                          qty > 0 &&
                          Number.isFinite(qty) &&
                          (Number(r.allowDecimals) || Number.isInteger(qty))
                        )
                          change(api.zenxposUpdateTempProductQty, {
                            ...id,
                            qty,
                          })
                      }}
                    >
                      Qty
                    </button>
                    {allowPriceOverride &&
                      Number(r.allowPriceOverride) === 1 && (
                        <button
                          onClick={() => {
                            const salePrice = Number(
                              prompt('Sale price', r.salePrice)
                            )
                            if (salePrice > 0 && Number.isFinite(salePrice))
                              change(api.zenxposUpdateTempProductSalePrice, {
                                ...id,
                                salePrice,
                              })
                          }}
                        >
                          Price
                        </button>
                      )}
                  </>
                )}
                <button
                  onClick={() => {
                    if (confirm(voided ? 'Restore item?' : 'Void item?'))
                      change(api.zenxposUpdateVoid, {
                        ...id,
                        voidFlag: voided ? 0 : 1,
                      })
                  }}
                >
                  {voided ? 'Restore' : 'Void'}
                </button>
              </div>
            )
          }}
        />
        {allowDiscount && live.some((r) => Number(r.allowDiscount)) && (
          <button
            onClick={() => {
              const value = prompt('Discount %', customer?.discount || '0')
              if (value !== null && Number(value) >= 0 && Number(value) <= 100)
                change(api.zenxposUpdateManualDiscount, {
                  customerId: customer?.id || '',
                  discountPercentage: Number(value),
                  discountValue: '',
                })
            }}
          >
            Discount
          </button>
        )}
        <div className="totals">
          <span>Subtotal {money(subtotal)}</span>
          <span>Discount {money(discount)}</span>
          <span>GST {money(d.totalGst)}</span>
          <span>Round off {money(round)}</span>
          <b>Payable {money(total)}</b>
        </div>
        <div className="tools">
          <label>
            Payment
            <select
              value={payment}
              onChange={(e) => setPayment(e.target.value)}
            >
              <option value="">Select mode</option>
              {methods.map((m) => (
                <option key={idOf(m)} value={idOf(m)}>
                  {m.paymentMode}
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={
              !mode || !live.length || !(total > 0) || (askStaff && !smId)
            }
            onClick={checkout}
          >
            Save bill
          </button>
          <button
            disabled={!rows.length}
            onClick={() => {
              if (confirm('Clear all items in the current bill?'))
                run(async () => {
                  await result(changeMethod(api.zenxposClearTempBill))
                  refresh()
                })
            }}
          >
            Clear bill
          </button>
        </div>
      </fieldset>
    </>
  )
}
