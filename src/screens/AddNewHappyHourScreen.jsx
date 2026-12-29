import { apiTime, inputTime } from './promotionTime'
import { businessDateTimeText } from '../utils/serverClock'
import { useEffect, useState } from 'react'
import {
  Field,
  StatusField,
  GROUP_TYPES,
  api,
  postMethod,
  useGroupOptions,
  ProductSearch,
  clampPercent,
} from './PromotionShared'

const blankProduct = () => ({
  id: '',
  productId: '',
  variantId: '',
  productCode: '',
  packSize: '',
  mrp: '',
  productFullName: '',
})
const dateIn = (v) => {
  const m = String(v || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : v || ''
}
const dateOut = (v) => (v ? v.split('-').reverse().join('-') : '')
const businessDate = () => dateIn(businessDateTimeText().slice(0, 10))
const blankGroup = () => ({
  id: '',
  groupType: '',
  groupId: '',
  groupName: '',
  discountPercentage: '',
})

export default function AddNewHappyHourScreen({
  editData,
  initialType = 'happyHours',
  onBack,
  onSuccess,
}) {
  const [tab, setTab] = useState(initialType)
  const [name, setName] = useState('')
  const [discount, setDiscount] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [fromTime, setFromTime] = useState('')
  const [toTime, setToTime] = useState('')
  const [status, setStatus] = useState(1)
  const [productsRows, setProductsRows] = useState([blankProduct()])
  const [groups, setGroups] = useState([])
  const [draft, setDraft] = useState(blankGroup())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const groupOptions = useGroupOptions()
  // Reset the editor whenever a different Happy Hour is selected.
  useEffect(() => {
    const d = editData
    const grouped = initialType === 'groupWise'
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab(grouped ? 'groupWise' : 'happyHours')
    setName(d?.happyHourName || '')
    setDiscount(
      d?.discountPercentage == null ? '' : String(d.discountPercentage)
    )
    setFrom(dateIn(d?.fromDate))
    setTo(dateIn(d?.toDate))
    setFromTime(inputTime(d?.fromTime))
    setToTime(inputTime(d?.toTime))
    setStatus(Number(d?.status ?? 1))
    setProductsRows(
      d?.products?.length
        ? d.products.map((x) => ({ ...blankProduct(), ...x }))
        : [blankProduct()]
    )
    setGroups(
      d?.groups?.map((x) => ({
        ...x,
        groupType: String(x.groupType),
        groupId: String(x.groupId),
        discountPercentage: String(x.discountPercentage ?? ''),
      })) || []
    )
    setDraft(blankGroup())
    setError('')
  }, [editData, initialType])
  const chooseProduct = (i, p) => {
    if (p.productId && productsRows.some((r, n) => n !== i && r.productId === p.productId))
      return setError(p.productFullName + ' is already in the exempted list.')
    setError('')
    setProductsRows((rows) =>
      rows.map((r, n) =>
        n === i
          ? {
              ...r,
              productId: p.productId,
              variantId: p.variantId,
              productCode: p.productCode,
              packSize: p.packSize,
              mrp: p.mrp,
              productFullName: p.productFullName,
            }
          : r
      )
    )
  }
  const setGroupType = async (type) => {
    setDraft({ ...blankGroup(), groupType: type })
    try {
      await groupOptions.load(type)
    } catch (e) {
      setError(e.response?.data?.message || e.message)
    }
  }
  const addGroup = () => {
    if (
      !draft.groupType ||
      !draft.groupId ||
      draft.discountPercentage === ''
    )
      return setError('Select a group type and name, then enter its discount.')
    if (
      groups.some(
        (g) => g.groupType === draft.groupType && g.groupId === draft.groupId
      )
    )
      return setError('That group is already added.')
    setGroups((g) => [...g, draft])
    setDraft(blankGroup())
    setError('')
  }
  const remove = async (rows, setter, i, endpoint) => {
    const item = rows[i]
    if (item.id) {
      if (!window.confirm('Remove this saved entry immediately?')) return
      try {
        const r = await postMethod(endpoint, { id: item.id })
        if (!r?.success) throw new Error(r?.message || 'Could not delete row')
      } catch (e) {
        setError(e.message)
        return
      }
    }
    setter(rows.filter((_, n) => n !== i))
  }
  const save = async (e) => {
    e.preventDefault()
    setError('')
    if (
      !name.trim() ||
      !from ||
      !to ||
      to <= from ||
      !fromTime ||
      !toTime ||
      toTime <= fromTime
    )
      return setError('Enter a name. To Date must be after From Date and To Time after From Time.')
    if (tab === 'happyHours' && discount === '')
      return setError('Enter a discount.')
    if (tab === 'groupWise' && !groups.length)
      return setError('Add at least one group and discount.')
    setBusy(true)
    try {
      const isEdit = Boolean(editData?.id)
      const payload =
        tab === 'happyHours'
          ? {
              happyHourName: name,
              discountPercentage: Number(discount),
              fromTime: apiTime(fromTime),
              toTime: apiTime(toTime),
              fromDate: dateOut(from),
              toDate: dateOut(to),
              status,
              products: productsRows
                .filter((x) => x.productId)
                .map((x) => ({
                  ...(isEdit ? { id: x.id || '' } : {}),
                  productId: x.productId,
                  variantId: x.variantId,
                })),
              ...(isEdit ? { id: editData.id } : {}),
            }
          : {
              happyHourName: name,
              fromTime: apiTime(fromTime),
              toTime: apiTime(toTime),
              fromDate: dateOut(from),
              toDate: dateOut(to),
              status,
              groups: groups.map((x) => ({
                ...(isEdit ? { id: x.id || '' } : {}),
                groupType: Number(x.groupType),
                groupId: Number(x.groupId),
                discountPercentage: Number(x.discountPercentage),
              })),
              ...(isEdit ? { id: editData.id } : {}),
            }
      const endpoint =
        tab === 'happyHours'
          ? isEdit
            ? api.zenxposUpdateHappyHour
            : api.zenxposAddHappyHours
          : isEdit
          ? api.zenxposUpdateGroupWiseHappyHour
          : api.zenxposGetAddGroupWiseHappyHours
      const res = await postMethod(endpoint, payload)
      if (!res?.success)
        throw new Error(
          res?.errors || res?.message || 'Could not save Happy Hour'
        )
      onSuccess(tab)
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
            {editData ? 'Edit Happy Hour' : 'Create Happy Hour'}
          </h2>
          <p className="text-sm text-[color:var(--muted-color)]">
            Set an active date and time window for discounts.
          </p>
        </div>
        <button type="button" className="retail-button" onClick={onBack}>
          Back to Happy Hours
        </button>
      </header>
      {!editData && (
        <div className="promotion-editor__tabs">
          <button
            className={
              tab === 'happyHours' ? 'retail-primary' : 'retail-button'
            }
            onClick={() => setTab('happyHours')}
          >
            Product Wise
          </button>
          <button
            className={tab === 'groupWise' ? 'retail-primary' : 'retail-button'}
            onClick={() => setTab('groupWise')}
          >
            Group Wise
          </button>
        </div>
      )}
      <form onSubmit={save} className="promotion-editor__form">
        <section className="promotion-card">
          <div className="promotion-card__heading"><h3>1. Offer</h3><p>Name, discount and availability.</p></div>
          <div className="promotion-fields">
            <Field label="Happy Hour Name *" value={name} onChange={setName} />
            {tab === 'happyHours' && (
              <Field
                label="Discount % *"
                inputMode="numeric"
                value={discount}
                onChange={(v) => setDiscount(clampPercent(v.replace(/\D/g, '')))}
              />
            )}
            <StatusField value={status} onChange={setStatus} />
          </div>
        </section>
        <section className="promotion-card">
          <div className="promotion-card__heading"><h3>2. Schedule</h3><p>Dates and the daily hours when the discount applies.</p></div>
          <div className="promotion-fields promotion-fields--two">
            <Field label="From Date *" type="date" min={editData ? undefined : businessDate()} value={from} onChange={setFrom} />
            <Field label="To Date *" type="date" min={from} value={to} onChange={setTo} />
            <Field label="From Time *" type="time" value={fromTime} onChange={setFromTime} />
            <Field label="To Time *" type="time" value={toTime} onChange={setToTime} />
          </div>
        </section>
        {tab === 'happyHours' ? (
          <section className="promotion-card">
            <div className="promotion-section-header">
              <div className="promotion-card__heading"><h3>3. Exempted items (optional)</h3><p>The discount does not apply to these products.</p></div>
              <button
                type="button"
                className="retail-button"
                onClick={() => setProductsRows((r) => [...r, blankProduct()])}
              >
                ＋ Add product
              </button>
            </div>
            {productsRows.map((row, i) => (
              <div className="promotion-product-row" key={row.id || row.productId + '-' + i}>
                <ProductSearch
                  label={'Exempted product ' + (i + 1)}
                  name={row.productFullName}
                  meta={[row.productCode, row.packSize].filter(Boolean).join(' · ')}
                  onChoose={(p) => chooseProduct(i, p)}
                  onClear={() =>
                    chooseProduct(i, { productId: null, variantId: null, productFullName: '', productCode: '', packSize: '', mrp: '' })
                  }
                />
                <button
                  className="retail-button promotion-row-action"
                  type="button"
                  onClick={() =>
                    remove(
                      productsRows,
                      setProductsRows,
                      i,
                      api.zenxposDeleteHappyHourChild
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </section>
        ) : (
          <section className="promotion-card space-y-4">
            <div className="promotion-card__heading"><h3>3. Discount groups</h3><p>Set a discount for a category, brand or other group.</p></div>
            <div className="promotion-group-editor-row">
              <label className="block space-y-1 text-sm">
                <span>Group Type</span>
                <select
                  className="retail-input w-full"
                  value={draft.groupType}
                  onChange={(e) => setGroupType(e.target.value)}
                >
                  <option value="">Select type</option>
                  {GROUP_TYPES.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-sm">
                <span>Group Name</span>
                <select
                  className="retail-input w-full"
                  value={draft.groupId}
                  onChange={(e) => {
                    const opt = groupOptions.options.find(
                      (x) => String(x.id) === e.target.value
                    )
                    setDraft((g) => ({
                      ...g,
                      groupId: e.target.value,
                      groupName: opt?.name || '',
                    }))
                  }}
                >
                  <option value="">Select name</option>
                  {groupOptions.options.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label="Discount %"
                type="number"
                min="0"
                max="100"
                value={draft.discountPercentage}
                onChange={(v) =>
                  setDraft((g) => ({ ...g, discountPercentage: clampPercent(v) }))
                }
              />
              <button
                className="retail-primary"
                type="button"
                onClick={addGroup}
              >
                Add group
              </button>
            </div>
            {groups.map((g, i) => (
              <div
                key={`${g.groupType}-${g.groupId}`}
                className="promotion-group-row"
              >
                <span>
                  {GROUP_TYPES.find((x) => x[0] === g.groupType)?.[1]}:{' '}
                  {g.groupName || g.groupId} · {g.discountPercentage}%
                </span>
                <button
                  type="button"
                  className="retail-button"
                  onClick={() =>
                    remove(
                      groups,
                      setGroups,
                      i,
                      api.zenxposDeleteGroupWiseHappyHourChild
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </section>
        )}
        {error && <p className="promotion-error" role="alert">{error}</p>}
        <div className="promotion-editor__actions">
          <button type="button" className="retail-button" onClick={onBack}>
            Cancel
          </button>
          <button className="retail-primary" disabled={busy}>
            {busy
              ? 'Saving…'
              : editData
              ? 'Update Happy Hour'
              : 'Save Happy Hour'}
          </button>
        </div>
      </form>
    </section>
  )
}
