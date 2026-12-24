import { duplicateProduct } from './discountDraft'
import { useEffect, useState } from 'react'
import {
  Field,
  StatusField,
  api,
  postMethod,
  useProducts,
} from './PromotionShared'

const blankRow = () => ({
  id: '',
  productId: '',
  variantId: '',
  productFullName: '',
  packSize: '',
  freeQty: '',
  discountPercentage: '',
})
const dateIn = (v) => {
  const m = String(v || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : v || ''
}
const dateOut = (v) => (v ? v.split('-').reverse().join('-') : '')
export default function AddNewBillBusterScreen({
  editData,
  onBack,
  onSuccess,
}) {
  const [name, setName] = useState('')
  const [billAmount, setBillAmount] = useState('')
  const [discount, setDiscount] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [status, setStatus] = useState(1)
  const [rows, setRows] = useState([blankRow()])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [activeRow, setActiveRow] = useState(0)
  const { products, searchProducts } = useProducts()
  // Reset the editor whenever the selected bill buster changes.
  useEffect(() => {
    const d = editData
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(d?.schemeName || '')
    setBillAmount(d?.billAmount == null ? '' : String(d.billAmount))
    setDiscount(
      d?.discountPercentage == null ? '' : String(d.discountPercentage)
    )
    setFrom(dateIn(d?.fromDate))
    setTo(dateIn(d?.toDate))
    setStatus(Number(d?.status ?? 1))
    setRows(
      d?.discounts?.length
        ? d.discounts.map((x) => ({
            ...blankRow(),
            ...x,
            freeQty: String(x.freeQty ?? ''),
            discountPercentage: String(x.discountPercentage ?? ''),
          }))
        : [blankRow()]
    )
    setError('')
  }, [editData])
  const update = (i, key, value) =>
    setRows((r) => r.map((x, n) => (n === i ? { ...x, [key]: value } : x)))
  const choose = (i, p) => {
    update(i, 'productId', p.productId)
    update(i, 'variantId', p.variantId)
    update(i, 'productFullName', p.productFullName)
    update(i, 'packSize', p.packSize)
    setQuery('')
    setActiveRow(-1)
  }
  const remove = async (i) => {
    const row = rows[i]
    setQuery('')
    setActiveRow(-1)
    if (row.id) {
      if (!window.confirm('Remove this saved entry immediately?')) return
      try {
        const r = await postMethod(api.zenxposDeleteBillBusterChild, {
          id: row.id,
        })
        if (!r?.success) throw new Error(r?.message || 'Could not delete row')
      } catch (e) {
        setError(e.message)
        return
      }
    }
    setRows((r) => r.filter((_, n) => n !== i))
  }
  const save = async (e) => {
    e.preventDefault()
    if (duplicateProduct(rows))
      return setError('Choose each product variant only once.')
    setError('')
    if (!name.trim() || !(Number(billAmount) >= 1) || !from || !to || to < from)
      return setError(
        'Enter scheme name and bill amount, and choose a valid date range.'
      )
    if (
      !(Number(discount) > 0) &&
      (!rows.some((r) => r.productId) ||
        rows.some(
          (r) =>
            r.productId &&
            !(Number(r.freeQty) > 0 || Number(r.discountPercentage) > 0)
        ))
    )
      return setError(
        'Enter a bill discount or select products with a free quantity or discount.'
      )
    setBusy(true)
    try {
      const main = Number(discount) > 0
      const payload = {
        schemeName: name.trim(),
        billAmount: Number(billAmount),
        discountPercentage: Number(discount) || 0,
        fromDate: dateOut(from),
        toDate: dateOut(to),
        status,
        discounts: main
          ? []
          : rows
              .filter((r) => r.productId)
              .map((r) => ({
                id: r.id || '',
                productId: r.productId,
                variantId: r.variantId,
                freeQty: Number(r.freeQty || 0),
                discountPercentage: Number(r.discountPercentage || 0),
              })),
        ...(editData?.id ? { id: editData.id } : {}),
      }
      const res = await postMethod(
        editData?.id ? api.zenxposUpdateBillBuster : api.zenxposAddBillBuster,
        payload
      )
      if (!res?.success)
        throw new Error(res?.errors || res?.message || 'Could not save scheme')
      onSuccess()
    } catch (err) {
      setError(
        err.response?.data?.errors || err.response?.data?.message || err.message
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="retail-panel promotion-editor space-y-6">
      <header className="promotion-editor__header">
        <div>
          <h2 className="promotion-editor__title">
            {editData ? 'Edit Bill Buster' : 'Create Bill Buster'}
          </h2>
          <p className="text-sm text-[color:var(--muted-color)]">
            Configure the bill threshold and its reward.
          </p>
        </div>
        <button type="button" className="retail-button" onClick={onBack}>
          Back to Bill Busters
        </button>
      </header>
      <form className="promotion-editor__form" onSubmit={save}>
        <section className="promotion-card"><div className="promotion-card__heading"><h3>Offer details</h3><p>Set the bill threshold, offer window and availability.</p></div><div className="promotion-fields">
          <Field label="Scheme Name *" value={name} onChange={setName} />
          <Field
            label="Bill Amount *"
            type="number"
            min="0"
            value={billAmount}
            onChange={setBillAmount}
          />
          <Field
            label="Scheme Discount % (optional)"
            type="number"
            min="0"
            max="100"
            value={discount}
            onChange={(v) => setDiscount(String(Math.min(100, Number(v || 0))))}
          />
          <Field
            label="From Date *"
            type="date"
            value={from}
            onChange={setFrom}
          />
          <Field label="To Date *" type="date" value={to} onChange={setTo} />
          <StatusField value={status} onChange={setStatus} />
        </div></section>
        <section className="promotion-card">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="promotion-card__heading"><h3>Product rewards</h3><p>Choose free items or a product discount when there is no overall scheme discount.</p></div>
              <p className="text-xs text-[color:var(--muted-color)]">
                Leave empty when using a scheme discount percentage.
              </p>
            </div>
            {!Number(discount) && (
              <button
                type="button"
                className="retail-button"
                onClick={() => setRows((r) => [...r, blankRow()])}
              >
                ＋ Add product
              </button>
            )}
          </div>
          {!Number(discount) &&
            rows.map((r, i) => (
              <div
                key={i}
                className="mb-3 grid gap-3 rounded-lg bg-[var(--input-bg)] p-3 md:grid-cols-[2fr_1fr_1fr_auto]"
              >
                <label className="relative block space-y-1 text-sm">
                  <span>Product</span>
                  <input
                    className="retail-input w-full"
                    value={i === activeRow && query ? query : r.productFullName}
                    placeholder="Search product"
                    onFocus={() => {
                      if (activeRow !== i) setQuery('')
                      setActiveRow(i)
                    }}
                    onChange={(e) => {
                      setActiveRow(i)
                      update(i, 'productId', null)
                      update(i, 'variantId', null)
                      update(i, 'productFullName', '')
                      update(i, 'packSize', '')
                      setQuery(e.target.value)
                      if (e.target.value.length > 1)
                        searchProducts(e.target.value)
                    }}
                  />
                  {i === activeRow && query && (
                    <div className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-lg border bg-[var(--panel-bg)] shadow">
                      {products.map((p) => (
                        <button
                          type="button"
                          key={`${p.productId}-${p.variantId}`}
                          className="block w-full p-2 text-left text-xs hover:bg-[var(--table-hover)]"
                          onClick={() => choose(i, p)}
                        >
                          {p.productFullName} · {p.packSize}
                        </button>
                      ))}
                    </div>
                  )}
                </label>
                <Field
                  label="Free Qty"
                  type="number"
                  min="0"
                  value={r.freeQty}
                  onChange={(v) => update(i, 'freeQty', v)}
                />
                <Field
                  label="Item Discount %"
                  type="number"
                  min="0"
                  max="100"
                  value={r.discountPercentage}
                  onChange={(v) => update(i, 'discountPercentage', v)}
                />
                <button
                  className="retail-button self-end"
                  type="button"
                  onClick={() => remove(i)}
                >
                  Remove
                </button>
              </div>
            ))}
        </section>
        {error && <p className="promotion-error" role="alert">{error}</p>}
        <div className="promotion-editor__actions">
          <button type="button" className="retail-button" onClick={onBack}>
            Cancel
          </button>
          <button className="retail-primary" disabled={busy}>
            {busy ? 'Saving…' : editData ? 'Update Scheme' : 'Save Scheme'}
          </button>
        </div>
      </form>
    </section>
  )
}
