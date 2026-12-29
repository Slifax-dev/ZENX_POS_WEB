import { useEffect, useState } from 'react'
import {
  Field,
  StatusField,
  api,
  postMethod,
  ProductSearch,
  clampPercent,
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
  }
  const remove = async (i) => {
    const row = rows[i]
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
    setError('')
    // The app leaves the other checks to the server; its date picker enforces this one.
    if (!from || !to || to <= from)
      return setError('To Date must be greater than From Date.')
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
          <p className="promotion-editor__eyebrow">PROMOTIONS</p>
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
        <section className="promotion-card">
          <div className="promotion-card__heading"><h3>1. Offer</h3><p>The bill amount that unlocks the reward.</p></div>
          <div className="promotion-fields">
            <Field label="Scheme Name *" value={name} onChange={setName} />
            <Field label="Bill Amount *" type="number" min="0" value={billAmount} onChange={setBillAmount} />
            <Field
              label="Scheme Discount % (optional)"
              type="number"
              min="0"
              max="100"
              value={discount}
              onChange={(v) => setDiscount(clampPercent(v))}
            />
          </div>
        </section>
        <section className="promotion-card">
          <div className="promotion-card__heading"><h3>2. Validity</h3><p>When this offer runs.</p></div>
          <div className="promotion-fields">
            <Field label="From Date *" type="date" value={from} onChange={setFrom} />
            <Field label="To Date *" type="date" min={from} value={to} onChange={setTo} />
            <StatusField value={status} onChange={setStatus} />
          </div>
        </section>
        <section className="promotion-card">
          <div className="promotion-section-header">
            <div className="promotion-card__heading"><h3>3. Product rewards</h3><p>Add free products or item discounts when no scheme discount is set.</p></div>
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
          {Number(discount) > 0 && (
            <div className="promotion-empty-tier">
              <span>Scheme discount is set, so product rewards are not needed.</span>
            </div>
          )}
          {!Number(discount) &&
            rows.map((r, i) => (
              <div
                key={r.id || r.productId + '-' + i}
                className="promotion-reward-row"
              >
                <ProductSearch
                  label="Product"
                  name={r.productFullName}
                  meta={r.packSize}
                  onChoose={(p) => choose(i, p)}
                  onClear={() => choose(i, { productId: null, variantId: null, productFullName: '', packSize: '' })}
                />
                <Field
                  label="Free Qty"
                  type="number"
                  min="0"
                  value={r.freeQty}
                  disabled={Number(r.discountPercentage) > 0 && !(Number(r.freeQty) > 0)}
                  onChange={(v) => update(i, 'freeQty', v)}
                />
                <Field
                  label="Item Discount %"
                  type="number"
                  min="0"
                  max="100"
                  value={r.discountPercentage}
                  disabled={Number(r.freeQty) > 0 && !(Number(r.discountPercentage) > 0)}
                  onChange={(v) => update(i, 'discountPercentage', clampPercent(v))}
                />
                <button
                  className="retail-button promotion-row-action"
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
