import {
  discountDraft,
  selectedProduct,
  existingDiscounts,
} from './discountDraft'
import { useState } from 'react'
import { toast } from 'sonner'
import { result } from '../dashboard/operations'
import {
  api,
  postMethod,
  PromotionPage,
  PromotionTable,
  Field,
  StatusField,
  GROUP_TYPES,
  usePromotionList,
  useGroupOptions,
  exportRows,
  ProductSearch,
  clampPercent,
  serialColumn,
  dateColumn,
  statusColumn,
} from './PromotionShared'

const types = {
  PurchaseWiseSchemesScreen: ['Purchase', 'Purchase Wise Discounts'],
  ItemWiseDiscountScreen: ['Item', 'Product Wise Discounts'],
  GroupWiseDiscountScreen: ['Group', 'Group Wise Discounts'],
}
function GroupSelect({ value, change, labelled }) {
  const { options, load } = useGroupOptions()
  const wrap = (label, control) =>
    labelled ? (
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{label}</span>
        {control}
      </label>
    ) : (
      control
    )
  return (
    <>
      {wrap('Group type', <select
        aria-label="Group type"
        className={'retail-input' + (labelled ? ' w-full' : '')}
        value={value.groupType || ''}
        onChange={(e) => {
          change({ groupType: e.target.value, groupId: '', groupName: '' })
          load(e.target.value).catch((e) =>
            toast.error(e.response?.data?.message || e.message)
          )
        }}
      >
        <option value="">Group type</option>
        {GROUP_TYPES.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>)}
      {wrap('Group name', <select
        aria-label="Group name"
        className={'retail-input' + (labelled ? ' w-full' : '')}
        onFocus={() => {
          if (value.groupType && !options.length)
            load(value.groupType).catch((e) => toast.error(e.message))
        }}
        value={value.groupId || ''}
        onChange={(e) => change({ groupId: e.target.value })}
      >
        <option value="">Group name</option>
        {value.groupId && !options.length && (
          <option value={value.groupId}>
            {value.groupName || value.groupId}
          </option>
        )}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>)}
    </>
  )
}
const productMeta = (p) =>
  [p?.productCode, p?.packSize, p?.mrp != null && 'MRP ₹' + p.mrp, p?.salePrice != null && 'Price ₹' + p.salePrice]
    .filter(Boolean)
    .join(' · ')
function Section({ title, hint, action, children, className = '' }) {
  return (
    <section className={'promotion-card ' + className}>
      <div className="promotion-section-header">
        <div className="promotion-card__heading">
          <h3>{title}</h3>
          <p>{hint}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
const flip = (date) => date?.split('-').reverse().join('-') || ''
function Editor({ kind, title, initial, close, saved }) {
  const [d, set] = useState(() => discountDraft(initial))
  const [checking, setChecking] = useState(false)
  // Same as the app: a product wise offer loads that product's saved offer;
  // purchase wise only fills in the product.
  async function chooseProduct(p) {
    const product = selectedProduct(p)
    if (kind === 'Purchase') return update(product)
    if (!p.productId) return update({ ...product, id: initial.id })
    update({
      ...product,
      id: initial.id,
      purchaseQty: '',
      freeProductId: undefined,
      freeVariantId: undefined,
      freeProductFullName: undefined,
      freePackSize: undefined,
      freeProductCode: undefined,
      freeSalePrice: undefined,
      freeMrp: undefined,
      freeQty: '',
      discountPercentage: '',
      discountValue: '',
    })
    setChecking(true)
    try {
      const [saved] = await existingDiscounts(postMethod, api.zenxposSearchItemWiseDiscount, product)
      if (saved) {
        const found = discountDraft(saved)
        set((old) => ({ ...old, ...found, ...product, id: initial.id || found.id, status: old.status }))
      }
    } catch (e) {
      toast.error(e.response?.data?.message || e.message || 'Could not check existing offers')
    } finally {
      setChecking(false)
    }
  }
  const [busy, setBusy] = useState(false)
  const update = (patch) => set((old) => ({ ...old, ...patch }))
  const field = (key, label, max, props) => (
    <Field
      type="number"
      min="0"
      step="any"
      max={max}
      label={label}
      value={d[key]}
      onChange={(v) => update({ [key]: v })}
      {...props}
    />
  )
  async function save(e) {
    e.preventDefault()
    if (busy || checking) return
    // Same rule as the app: only group discounts may start and end on one day.
    if (!d.fromDate || !d.toDate || d.toDate < d.fromDate)
      return toast.error('Choose a valid date range')
    if (kind !== 'Group' && d.toDate === d.fromDate)
      return toast.error('To date must be after From date')
    const body = {
      fromDate: flip(d.fromDate),
      toDate: flip(d.toDate),
      status: d.status,
      ...(d.id ? { id: d.id } : {}),
    }
    if (kind === 'Group') {
      // The app accepts any entered discount from 0 to 100.
      if (!d.groupType || !d.groupId || String(d.discount ?? '').trim() === '' || !(d.discount >= 0 && d.discount <= 100))
        return toast.error('Select a group and enter a discount from 0 to 100')
      Object.assign(body, {
        groupType: +d.groupType,
        groupId: +d.groupId,
        discount: +d.discount,
      })
    } else {
      if (!d.productId) return toast.error('Select a product')
      Object.assign(body, { productId: d.productId, variantId: d.variantId })
      if (kind === 'Purchase') {
        const empty = (v) => String(v ?? '').trim() === ''
        if (!d.discounts.length || d.discounts.some((x) => empty(x.purchaseQty) || empty(x.salePrice)))
          return toast.error('All scheme rows must be filled')
        body.discounts = d.discounts.map((x) => ({
          ...(d.id ? { id: x.id || null } : {}),
          purchaseQty: +x.purchaseQty,
          salePrice: +x.salePrice,
        }))
      } else {
        if (String(d.purchaseQty ?? '').trim() === '')
          return toast.error('Purchase quantity is required')
        if (!(d.freeQty > 0 || d.discountPercentage > 0 || d.discountValue > 0))
          return toast.error('Please provide either Free Qty, Discount %, or Discount Value')
        Object.assign(body, {
          purchaseQty: +d.purchaseQty,
          freeProductId: Number(d.freeProductId) || null,
          freeVariantId: Number(d.freeVariantId) || null,
          freeQty: +d.freeQty || 0,
          discountPercentage: +d.discountPercentage || 0,
          discountValue: +d.discountValue || 0,
        })
      }
    }
    setBusy(true)
    try {
      await result(
        postMethod(
          api['zenxpos' + (d.id ? 'Update' : 'Add') + kind + 'WiseDiscount'],
          body
        )
      )
      saved()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function remove(row) {
    if (row.id) {
      if (!window.confirm('Delete this saved price immediately?')) return
      setBusy(true)
      try {
        await result(
          postMethod(api.zenxposDeleteChildPurchaseWiseDiscount, { id: row.id })
        )
      } catch (e) {
        toast.error(e.message)
        return
      } finally {
        setBusy(false)
      }
    }
    update({ discounts: d.discounts.filter((x) => x !== row) })
  }
  return (
    <form onSubmit={save} className="retail-panel promotion-editor promotion-inline-editor">
      <header className="promotion-editor__header">
        <div>
          <p className="promotion-editor__eyebrow">PROMOTIONS</p>
          <h2 className="promotion-editor__title">{d.id ? 'Edit' : 'Create'} {title.slice(0, -1)}</h2>
          <p>Set the offer rules, discount and active dates.</p>
        </div>
        <button type="button" className="retail-button" onClick={close}>Back to offers</button>
      </header>
      {checking && <p className="promotion-info" role="status">Checking existing offers...</p>}
      {!initial.id && d.id && (
        <p className="promotion-info" role="status">Saved offer for this product is loaded. Saving will update it.</p>
      )}
      <fieldset disabled={busy || checking} className="promotion-editor__fieldset">
        {kind === 'Group' ? (
          <Section title="1. Group" hint="Choose which products get the discount.">
            <div className="promotion-fields">
              <GroupSelect value={d} change={update} labelled />
              {field('discount', 'Discount %', 100, { onChange: (v) => update({ discount: clampPercent(v) }) })}
            </div>
          </Section>
        ) : (
          <Section title="1. Product" hint={kind === 'Item' ? 'The product the customer has to buy.' : 'The product these price tiers apply to.'}>
            <ProductSearch label="Product" name={d.productFullName} meta={productMeta(d)}
              onChoose={chooseProduct} onClear={() => chooseProduct({})} />
          </Section>
        )}
        {kind === 'Item' && (
          <Section title="2. Reward" hint="Choose one: free item, discount % or discount amount.">
            <div className="promotion-fields">
              {field('purchaseQty', 'Purchase quantity')}
              {field('discountPercentage', 'Discount %', 100, {
                disabled: (Number(d.discountValue) > 0 || Number(d.freeQty) > 0) && !(Number(d.discountPercentage) > 0),
                onChange: (v) => update({ discountPercentage: clampPercent(v) }),
              })}
              {field('discountValue', 'Discount amount (₹)', undefined, {
                disabled: (Number(d.discountPercentage) > 0 || Number(d.freeQty) > 0) && !(Number(d.discountValue) > 0),
              })}
            </div>
            <div className="promotion-free">
              <ProductSearch label="Free product (optional)" name={d.freeProductFullName}
                meta={productMeta({ packSize:d.freePackSize, productCode:d.freeProductCode, mrp:d.freeMrp, salePrice:d.freeSalePrice })}
                onChoose={(p) => update({ freeProductId:p.productId, freeVariantId:p.variantId, freeProductFullName:p.productFullName, freePackSize:p.packSize, freeProductCode:p.productCode, freeSalePrice:p.salePrice, freeMrp:p.mrp, freeQty:'' })}
                onClear={() => update({ freeProductId:undefined, freeVariantId:undefined, freeProductFullName:undefined, freePackSize:undefined, freeProductCode:undefined, freeSalePrice:undefined, freeMrp:undefined, freeQty:'' })} />
              {field('freeQty', 'Free quantity', undefined, {
                disabled: (Number(d.discountPercentage) > 0 || Number(d.discountValue) > 0) && !(Number(d.freeQty) > 0),
              })}
            </div>
          </Section>
        )}
        {kind === 'Purchase' && (
          <Section title="2. Price tiers" hint="Add each purchase quantity and its sale price." className="promotion-pricing-card"
            action={<button type="button" className="retail-button" onClick={() => update({ discounts: [...d.discounts, {}] })}>+ Add price tier</button>}>
            {d.discounts.length ? (
              <div className="promotion-price-list">
                {d.discounts.map((row, i) => (
                  <div key={i} className="promotion-price-row">
                    <Field label="Purchase quantity" type="number" min="0" step="any" value={row.purchaseQty}
                      onChange={(v) => update({ discounts:d.discounts.map((x) => x === row ? { ...x, purchaseQty:v } : x) })} />
                    <Field label="Sale price" type="number" min="0" step="any" value={row.salePrice}
                      onChange={(v) => update({ discounts:d.discounts.map((x) => x === row ? { ...x, salePrice:v } : x) })} />
                    {d.discounts.length > 1 && (
                      <button type="button" className="retail-button promotion-price-row__remove" onClick={() => remove(row)}>Remove</button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="promotion-empty-tier"><strong>No price tiers added</strong><span>Add a tier to define the offer price.</span></div>
            )}
          </Section>
        )}
        <Section title={(kind === 'Group' ? '2' : '3') + '. Validity'} hint="When this offer runs.">
          <div className="promotion-fields">
            <Field label="From date" type="date" value={d.fromDate} onChange={(fromDate) => update({ fromDate })} />
            <Field label="To date" type="date" min={d.fromDate} value={d.toDate} onChange={(toDate) => update({ toDate })} />
            <StatusField value={d.status} onChange={(status) => update({ status })} />
          </div>
        </Section>
        <footer className="promotion-editor__actions">
          <button type="button" className="retail-button" onClick={close}>Cancel</button>
          <button className="retail-primary">{d.id ? 'Update discount' : 'Save discount'}</button>
        </footer>
      </fieldset>
    </form>
  )
}
export default function WiseDiscount({ name }) {
  const [kind, title] = types[name]
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [group, setGroup] = useState({})
  const [edit, setEdit] = useState(null)
  const list = usePromotionList(
    api['zenxposGet' + kind + 'WiseDiscounts'],
    kind.toLowerCase() + 'WiseDiscounts',
    search,
    status,
    kind === 'Group'
      ? {
          groupType: Number(group.groupType) || null,
          groupId: Number(group.groupId) || null,
        }
      : {}
  )
  if (edit)
    return (
      <Editor
        kind={kind}
        title={title}
        initial={edit}
        close={() => setEdit(null)}
        saved={() => {
          setEdit(null)
          list.load(1)
          toast.success('Discount saved')
        }}
      />
    )
  const tiers = (r) =>
    r.discounts?.length
      ? r.discounts[0].purchaseQty + ' / ₹' + r.discounts[0].salePrice +
        (r.discounts.length > 1 ? ' (+' + (r.discounts.length - 1) + ' more)' : '')
      : '-'
  const product = (label) => ({
    label,
    text: (r) => r.productFullName || '—',
    render: (r) => <strong className="promotion-table__name">{r.productFullName || '—'}</strong>,
  })
  const columns = [
    serialColumn(list),
    ...(kind === 'Group'
      ? [
          { label: 'Group Type', key: 'groupTypeName' },
          { label: 'Group Name', key: 'groupName' },
          { label: 'Discount %', key: 'discount' },
        ]
      : [
          product(kind === 'Purchase' ? 'Item Name' : 'Product Name'),
          { label: 'Pack Size', key: 'packSize' },
          { label: 'MRP', key: 'mrp' },
          kind === 'Purchase'
            ? { label: 'Qty/Price', render: tiers }
            : { label: 'Discount %', key: 'discountPercentage' },
        ]),
    dateColumn('Expires on'),
    statusColumn(),
  ]
  return (
    <PromotionPage
      {...list}
      title={title}
      description={
        kind === 'Purchase'
          ? 'Special sale prices when customers buy more'
          : kind === 'Item'
          ? 'Free items and discounts on a product'
          : 'One discount for a whole category, brand or group'
      }
      addLabel={kind === 'Purchase' ? 'New Scheme' : 'Add New'}
      searchPlaceholder={
        kind === 'Purchase' ? 'Search by Purchase Name' : 'Search by Product Name'
      }
      hideSearch={kind === 'Group'}
      search={search}
      setSearch={setSearch}
      status={status}
      setStatus={setStatus}
      extraFilters={
        kind === 'Group' && (
          <GroupSelect
            value={group}
            change={(patch) => setGroup({ ...group, ...patch })}
          />
        )
      }
      onReset={() => setGroup({})}
      onAdd={() => setEdit({})}
      onExport={(format) =>
        exportRows(kind + '-discounts', list.rows, columns, format, title)
      }
    >
      <PromotionTable
        rows={list.rows}
        columns={columns}
        onEdit={async (row) => {
          try {
            setEdit(
              await result(
                postMethod(api['zenxposGet' + kind + 'WiseDiscountById'], {
                  id: row.id,
                })
              )
            )
          } catch (e) {
            toast.error(e.message)
          }
        }}
      />
    </PromotionPage>
  )
}
