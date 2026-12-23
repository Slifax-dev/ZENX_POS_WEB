import { useState } from 'react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod, getMethod, changeMethod } from '../api/axiosInstance'
import { result, useAction, money, displayDate, today } from './operations'
import { SaleDialog as Modal, AmountEntry, ConfirmSale } from './SaleDialog'
import { Table } from './Tables'
import { refundSummaryFromTemp, refundSaveBody } from './refundLines'
import { originalPaymentShares, refundPaymentSplit } from './refundPayments'
const post = (url, body) => result(postMethod(url, body))
const clearRefund = () =>
  result(changeMethod(api.zenxposClearTempBill, { billMode: 4 }))
const same = (a, b) =>
  String(a.productId) === String(b.productId) &&
  String(a.variantId) === String(b.variantId)
const quantity = (items, r) =>
  items.filter((i) => same(i, r)).reduce((s, i) => s + Number(i.qty), 0)
import { Receipt } from './Receipt'
export function BillDialog({ kind, close, reset, customer, config, previous }) {
  const { busy, run } = useAction()
  const [list, setList] = useState([])
  const [entry, setEntry] = useState(null)
  const [question, ask] = useState(null)
  const [warning, warn] = useState('')
  function perform(fn) {
    run(async () => {
      warn('')
      try {
        await fn()
      } catch (e) {
        warn(e.response?.data?.message || e.message || 'Request failed')
      }
    })
  }
  const [bill, setBill] = useState(null)
  const [refund, setRefund] = useState(null)
  const [locked, setLocked] = useState(false)
  const [credit, setCredit] = useState(null)
  const [done, setDone] = useState('')
  const isRefund = kind === 'Refund'
  const summary = refundSummaryFromTemp(refund)
  const split = refundPaymentSplit(
    originalPaymentShares(bill?.data.payments || []),
    summary.total
  )
  const validSplit =
    split.length > 0 &&
    Math.abs(split.reduce((sum, p) => sum + p.amount, 0) - summary.total) <
      0.0001
  async function search(fields) {
    if (kind === 'Hold') {
      if (!fields.customerMobile.trim() && !fields.customerName.trim())
        throw Error('Enter a mobile number or customer name.')
      await post(api.zenxposSuspendBill, fields)
      reset()
      close()
      toast.success('Bill held')
      return
    }
    if (kind === 'Recall') {
      setList(await post(api.zenxposGetSuspendedItems, fields))
      return
    }
    const query = {
      billDate: displayDate(fields.date),
      billNumber: Number(fields.number),
    }
    if (!Number.isSafeInteger(query.billNumber) || query.billNumber <= 0)
      throw Error('Invalid bill number')
    if (isRefund)
      await post(api.zenxposCheckRefundBill, {
        billDate: query.billDate,
        billNo: query.billNumber,
      })
    const data = await post(api.zenxposGetPrint, query)
    if (!data?.billDetails) throw Error('Bill not found')
    const cancelled = [3, 5].includes(Number(data.billDetails.billMode))
    if (cancelled && kind !== 'Reprint') throw Error('Bill already cancelled')
    if (isRefund) {
      await clearRefund()
      setRefund({ items: [] })
    }
    setBill({ data, query, cancelled })
  }
  async function edit(r, remove, qty = 0) {
    if (!remove && !(qty > 0)) return
    if (
      !remove &&
      r.allowDecimals != null &&
      !Number(r.allowDecimals) &&
      !Number.isInteger(qty)
    )
      throw Error('Enter a whole quantity')
    if (
      !Number.isFinite(qty) ||
      (!remove &&
        !(quantity(bill.data.items, r) >= qty + quantity(refund.items, r)))
    )
      throw Error('Quantity exceeds original bill')
    setRefund(null)
    try {
      await post(
        remove
          ? api.zenxposUpdateTempProductQty
          : api.zenxposAddRefundProductToTemp,
        {
          ...bill.query,
          productId: r.productId,
          variantId: r.variantId,
          qty,
          ...(remove ? { billMode: 4 } : {}),
        }
      )
    } finally {
      await reload()
    }
  }
  async function reload() {
    const data = await result(
      getMethod(api.zenxposGetTempBillItems, { billMode: 4 })
    )
    if (!Array.isArray(data?.items)) throw Error('Unable to load refund')
    setRefund(data)
  }
  function confirmBill() {
    ask({
      title: isRefund ? 'Confirm refund' : 'Confirm cancellation',
      message:
        (isRefund ? 'Refund ' + money(summary.total) + ' for' : 'Cancel') +
        ' bill #' +
        bill.query.billNumber +
        ' dated ' +
        bill.query.billDate +
        '?',
      onYes: () => perform(submit),
    })
  }
  async function submit() {
    if (locked || done) return
    const { billNumber, billDate } = bill.query
    try {
      if (isRefund) {
        const payments = split.map(({ paymentModeId, amount }) => ({
          paymentModeId,
          amount,
        }))
        const saved = await post(
          api.zenxposSaveRefundBill,
          refundSaveBody(
            summary,
            { ...bill.query, customerId: bill.data.customerDetails?.id },
            payments
          )
        )
        setDone('Refund saved ' + (saved?.billNo || ''))
        if (saved?.billNo) {
          const date = String(saved.billDate || displayDate(today())).split(
            /[ T]/
          )[0]
          const query = {
            billNumber: Number(saved.billNo),
            billDate: /^\d{4}-/.test(date) ? displayDate(date) : date,
          }
          try {
            const data = await post(api.zenxposGetPrint, query)
            if (data?.billDetails) setCredit({ ...query, data })
          } catch {
            toast.warning('Refund saved. Use Reprint for a receipt.')
          }
        }
      } else {
        await post(api.zenxposOveringBill, { billNo: billNumber, billDate })
        setDone('CANCELLED')
      }
    } catch (e) {
      if (e.isAxiosError && (!e.response || e.response.status >= 500))
        setLocked(true)
      throw e
    }
  }
  const columns = {
    productFullName: 'Product',
    qty: 'Qty',
    salePrice: 'Price',
    discountAmount: 'Discount',
  }
  return (
    <Modal
      wide={!!bill || kind === 'Recall'}
      kind="lookup"
      title={kind}
      close={() => {
        if (!busy) close()
      }}
    >
      {entry && <AmountEntry entry={entry} close={() => setEntry(null)} />}
      {question && <ConfirmSale question={question} close={() => ask(null)} />}
      {warning && <p role="alert">{warning}</p>}
      <fieldset disabled={busy || locked} className="space-y-3">
        {!bill && (
          <form
            className="tools"
            onSubmit={(e) => {
              e.preventDefault()
              const fields = Object.fromEntries(new FormData(e.currentTarget))
              perform(() => search(fields))
            }}
          >
            {kind === 'Hold' ? (
              <>
                <label>
                  Mobile Number
                  <input
                    name="customerMobile"
                    placeholder="Enter mobile number"
                    inputMode="tel"
                    maxLength={10}
                    defaultValue={customer?.mobile}
                    pattern="[0-9]{10}"
                  />
                </label>
                <label>
                  Customer Name
                  <input
                    name="customerName"
                    placeholder="Enter customer name"
                    defaultValue={customer?.customerName}
                  />
                </label>
              </>
            ) : kind === 'Recall' ? (
              <input name="searchStr" placeholder="Name, number or mobile" />
            ) : (
              <>
                <label>
                  Bill number
                  <input
                    required
                    type="number"
                    min="1"
                    name="number"
                    defaultValue={
                      kind === 'Reprint' ? previous?.number : undefined
                    }
                  />
                </label>
                <label>
                  Date
                  <input
                    required
                    type="date"
                    name="date"
                    max={today()}
                    defaultValue={
                      kind === 'Reprint' && previous?.date
                        ? displayDate(previous.date)
                        : today()
                    }
                  />
                </label>
              </>
            )}
            <div className="dialog-footer flex items-center justify-end mt-2 w-full gap-1.5 [&_button]:flex-1 [&_button]:min-w-0">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button className="primary">
                {kind === 'Hold' ? 'Hold bill' : 'Find bill'}
              </button>
            </div>
          </form>
        )}
        {kind === 'Recall' && (
          <Table
            columns={{
              suspendedNumber: 'Hold #',
              customerName: 'Customer',
              customerMobile: 'Mobile',
            }}
            rows={list}
            actions={(r) => (
              <button
                onClick={() =>
                  perform(async () => {
                    await post(api.zenxposResumeSuspendedBill, {
                      suspendedNumber: r.suspendedNumber,
                    })
                    reset()
                    close()
                  })
                }
              >
                Resume
              </button>
            )}
          />
        )}
        {bill && !isRefund && (
          <>
            <Receipt
              config={config}
              data={bill.data}
              number={bill.query.billNumber}
              date={bill.query.billDate}
              label={
                done ||
                (bill.cancelled
                  ? 'CANCELLED'
                  : kind === 'Reprint'
                  ? 'DUPLICATE'
                  : 'Cancellation preview')
              }
            />
            {kind === 'Cancel bill' && !done && (
              <button onClick={confirmBill}>Confirm cancellation</button>
            )}
          </>
        )}
        {credit && (
          <>
            <Receipt
              config={config}
              label="REFUND"
              number={credit.billNumber}
              date={credit.billDate}
              data={credit.data}
            />
          </>
        )}
        {bill && isRefund && !credit && (
          <>
            <h3>
              Original bill #{bill.query.billNumber} · {bill.query.billDate}
            </h3>
            {!done && refund && (
              <Table
                rows={bill.data.items}
                columns={columns}
                actions={(r) => (
                  <button
                    disabled={
                      !r.productId ||
                      !r.variantId ||
                      quantity(bill.data.items, r) <= quantity(refund.items, r)
                    }
                    onClick={() =>
                      setEntry({
                        title: 'Return quantity',
                        value: 1,
                        whole:
                          r.allowDecimals != null && !Number(r.allowDecimals),
                        limit:
                          quantity(bill.data.items, r) -
                          quantity(refund.items, r),
                        onSave: (q) => perform(() => edit(r, false, q)),
                      })
                    }
                  >
                    Return item
                  </button>
                )}
              />
            )}
            {!refund && !busy && (
              <button onClick={() => perform(reload)}>Reload refund</button>
            )}
            {refund && (
              <>
                <h3>{done || 'Items to refund'}</h3>
                <Table
                  rows={refund.items}
                  columns={columns}
                  actions={
                    done
                      ? undefined
                      : (r) => (
                          <button onClick={() => perform(() => edit(r, true))}>
                            Remove
                          </button>
                        )
                  }
                />
                <b>Refund {money(summary.total)}</b>
                {split.map((p) => (
                  <p key={p.paymentModeId}>
                    {p.paymentMode || p.paymentModeId} {money(p.amount)}
                  </p>
                ))}
                {!done &&
                  refund.items.length > 0 &&
                  (validSplit ? (
                    <button className="primary" onClick={confirmBill}>
                      Confirm refund
                    </button>
                  ) : (
                    <p>Cannot verify original payment split.</p>
                  ))}
              </>
            )}
          </>
        )}
        {locked && (
          <p role="alert">
            Confirmation unavailable. Verify the transaction before retrying.
          </p>
        )}
      </fieldset>
    </Modal>
  )
}
