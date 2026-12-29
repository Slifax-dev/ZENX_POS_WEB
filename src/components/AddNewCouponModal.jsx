import { useEffect, useState } from 'react'
import {
  Field,
  Modal,
  StatusField,
  api,
  clampPercent,
  getMethod,
  postMethod,
} from '../screens/PromotionShared'

const fresh = {
  couponName: '',
  couponCode: '',
  minAmount: '',
  discountPercentage: '',
  discountValue: '',
  fromDate: '',
  toDate: '',
  couponUsageTypeId: '',
  validationMode: '',
  lockDays: '',
  status: 1,
}
const toInputDate = (value) => {
  if (!value) return ''
  const m = String(value).match(/^(\d{2})-(\d{2})-(\d{4})$/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : value
}
const toApiDate = (value) => (value ? value.split('-').reverse().join('-') : '')

export default function AddNewCouponModal({
  isVisible,
  onClose,
  onSuccess,
  editData,
}) {
  const [form, setForm] = useState(fresh)
  const [types, setTypes] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Coupon editing initializes the form when the dialog opens or its record changes.
  useEffect(() => {
    if (!isVisible) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError('')
    setForm(
      editData
        ? {
            ...fresh,
            ...editData,
            fromDate: toInputDate(editData.fromDate),
            toDate: toInputDate(editData.toDate),
            couponUsageTypeId: editData.couponUsageTypeId ?? '',
            validationMode: String(editData.validationMode ?? ''),
            status: Number(editData.status ?? 1),
            discountPercentage: Number(editData.discountPercentage || 0)
              ? String(editData.discountPercentage)
              : '',
            discountValue: Number(editData.discountValue || 0)
              ? String(editData.discountValue)
              : '',
          }
        : fresh
    )
    getMethod(api.zenxposGetCouponUsageTypes)
      .then((r) => setTypes(r?.data || []))
      .catch(() => setTypes([]))
  }, [isVisible, editData])
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const usage = String(form.couponUsageTypeId)
  const mode = String(form.validationMode)
  const lock =
    mode === '1'
      ? ''
      : mode === '2'
      ? { 1: '1', 2: '1', 3: '7', 4: '30' }[usage] || ''
      : ''
  const save = async (e) => {
    e.preventDefault()
    setError('')
    if (
      !form.couponName.trim() ||
      !/^(?=.*[A-Za-z])[A-Za-z0-9\s]+$/.test(form.couponName.trim())
    )
      return setError('Enter a valid coupon name.')
    if (
      !form.couponCode.trim() ||
      !/^(?=.*[A-Za-z])[A-Za-z0-9]+$/.test(form.couponCode.trim())
    )
      return setError('Coupon code must contain letters and numbers only.')
    if (
      (!form.discountPercentage && !form.discountValue) ||
      !form.fromDate ||
      !form.toDate ||
      !usage ||
      !mode ||
      form.minAmount === '' ||
      !(Number(form.minAmount) >= 0)
    )
      return setError(
        'Fill all required fields and enter either a discount percentage or amount.'
      )
    if (form.toDate <= form.fromDate)
      return setError('To Date must be greater than From Date.')
    setBusy(true)
    try {
      const payload = {
        couponName: form.couponName,
        couponCode: form.couponCode,
        minAmount: Number(form.minAmount),
        discountPercentage: Number(form.discountPercentage) || null,
        discountValue: Number(form.discountValue) || null,
        fromDate: toApiDate(form.fromDate),
        toDate: toApiDate(form.toDate),
        couponUsageTypeId: Number(form.couponUsageTypeId),
        validationMode: Number(form.validationMode),
        lockDays: Number(lock) || null,
        status: form.status,
        ...(editData ? { id: editData.id } : {}),
      }
      const res = await postMethod(
        editData ? api.zenxposUpdateCoupon : api.zenxposAddCoupon,
        payload
      )
      if (!res?.success)
        throw new Error(res?.errors || res?.message || 'Could not save coupon.')
      onClose()
      onSuccess?.()
    } catch (err) {
      setError(
        err.response?.data?.errors || err.response?.data?.message || err.message
      )
    } finally {
      setBusy(false)
    }
  }
  if (!isVisible) return null
  return (
    <Modal
      title={editData ? 'Edit Coupon' : 'Create Coupon'}
      close={onClose}
      wide
    >
      <form onSubmit={save} className="promotion-editor__form promotion-coupon-form">
        <section className="promotion-card">
          <div className="promotion-card__heading"><h3>1. Coupon</h3><p>Name shown to staff and the code the customer gives.</p></div>
          <div className="promotion-fields">
          <Field label="Coupon Name *" value={form.couponName} onChange={(v) => set('couponName', v)} />
          <Field label="Coupon Code *" value={form.couponCode} onChange={(v) => set('couponCode', v)} />
          <StatusField value={form.status} onChange={(v) => set('status', v)} />
          </div>
        </section>
        <section className="promotion-card">
          <div className="promotion-card__heading"><h3>2. Discount</h3><p>Fill either a percentage or an amount.</p></div>
          <div className="promotion-fields">
          <Field
            label="Discount %"
            type="number"
            min="0"
            max="100"
            disabled={Boolean(form.discountValue) && !form.discountPercentage}
            value={form.discountPercentage}
            onChange={(v) => set('discountPercentage', clampPercent(v))}
          />
          <Field
            label="Discount Value (₹)"
            type="number"
            min="0"
            disabled={Boolean(form.discountPercentage) && !form.discountValue}
            value={form.discountValue}
            onChange={(v) => set('discountValue', v)}
          />
          <Field label="Minimum Amount *" type="number" min="0" value={form.minAmount} onChange={(v) => set('minAmount', v)} />
          </div>
        </section>
        <section className="promotion-card">
          <div className="promotion-card__heading"><h3>3. Validity and usage</h3><p>When it can be used and how often.</p></div>
          <div className="promotion-fields">
          <Field label="From Date *" type="date" value={form.fromDate} onChange={(v) => set('fromDate', v)} />
          <Field label="To Date *" type="date" min={form.fromDate} value={form.toDate} onChange={(v) => set('toDate', v)} />
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Usage Type *</span>
            <select
              className="retail-input w-full"
              value={usage}
              onChange={(e) => set('couponUsageTypeId', e.target.value)}
            >
              <option value="">Select usage type</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.couponUsageType}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Validation Mode *</span>
            <select
              className="retail-input w-full"
              value={mode}
              onChange={(e) => set('validationMode', e.target.value)}
            >
              <option value="">Select mode</option>
              <option value="1">Calendar</option>
              <option value="2">Rolling</option>
            </select>
          </label>
          <Field label="Lock Days" value={lock} onChange={() => {}} readOnly />
          </div>
        </section>
        {error && <p className="promotion-error" role="alert">{error}</p>}
        <div className="promotion-editor__actions">
          <button type="button" className="retail-button" onClick={onClose}>
            Cancel
          </button>
          <button disabled={busy} className="retail-primary">
            {busy ? 'Saving…' : editData ? 'Update Changes' : 'Save Coupon'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
