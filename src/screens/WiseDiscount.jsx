import {
  discountDraft,
  selectedProduct,
  existingDiscounts,
  offerText,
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
} from './PromotionShared'

const types = {
  PurchaseWiseSchemesScreen: ['Purchase', 'Purchase Wise Discounts'],
  ItemWiseDiscountScreen: ['Item', 'Product Wise Discounts'],
  GroupWiseDiscountScreen: ['Group', 'Group Wise Discounts'],
}
function GroupSelect({ value, change }) {
  const { options, load } = useGroupOptions()
  return (
    <>
      <select
        aria-label="Group type"
        className="retail-input"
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
      </select>
      <select
        aria-label="Group name"
        className="retail-input"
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
      </select>
    </>
  )
}
function Product({ label, name, choose, detail }) {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  if (name)
    return (
      <div>
        {label} · {name}
        <small className="block text-[var(--muted-color)]">
          {[
            detail?.productCode,
            detail?.packSize,
            detail?.mrp != null ? 'MRP ₹' + detail.mrp : '',
            detail?.salePrice != null ? 'Price ₹' + detail.salePrice : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>{' '}
        <button
          className="retail-link"
          type="button"
          onClick={() => choose({})}
        >
          Clear
        </button>
      </div>
    )
  return (
    <div>
      <Field
        label={label}
        value={query}
        onChange={(v) => {
          setQuery(v)
          setItems([])
        }}
      />
      <button
        type="button"
        className="retail-button"
        disabled={!query.trim()}
        onClick={async () => {
          try {
            const rows = await result(
              postMethod(api.zenxposSearchProducts, { searchStr: query.trim() })
            )
            setItems(rows)
            if (!rows.length) toast.info('No products found')
          } catch (e) {
            toast.error(e.message)
          }
        }}
      >
        Find product
      </button>
      <div className="max-h-44 overflow-auto">
        {items.map((p) => (
          <button
            className="block p-2 text-left"
            type="button"
            key={[p.productId, p.variantId].join('-')}
            onClick={() => {
              choose(p)
              setQuery('')
              setItems([])
            }}
          >
            {p.productFullName} · {p.packSize} · {p.salePrice}
          </button>
        ))}
      </div>
    </div>
  )
}
const flip = (date) => date?.split('-').reverse().join('-') || ''
function Editor({ kind, title, initial, close, saved }) {
  const [d, set] = useState(() => discountDraft(initial))
  const [matches, setMatches] = useState([])
  const [selected, setSelected] = useState(null)
  const [checking, setChecking] = useState(false)
  async function chooseProduct(p) {
    const product = selectedProduct(p)
    setMatches([])
    setSelected(null)
    if (initial.id) {
      update(product)
      return
    }
    if (!p.productId) {
      set(discountDraft())
      return
    }
    setChecking(true)
    try {
      const url =
        kind === 'Item'
          ? api.zenxposSearchItemWiseDiscount
          : api.zenxposSearchPurchaseWiseDiscount
      const rows = await existingDiscounts(postMethod, url, product)
      setMatches(rows)
      setSelected(product)
      if (rows.length === 1) set(discountDraft({ ...product, ...rows[0] }))
      else if (d.id) set(discountDraft(product))
      else update(product)
    } catch (e) {
      toast.error(
        e.response?.data?.message ||
          e.message ||
          'Could not check existing offers'
      )
    } finally {
      setChecking(false)
    }
  }
  const [busy, setBusy] = useState(false)
  const update = (patch) => set((old) => ({ ...old, ...patch }))
  const field = (key, label, max) => (
    <Field
      type="number"
      min="0"
      step="any"
      max={max}
      label={label}
      value={d[key]}
      onChange={(v) => update({ [key]: v })}
    />
  )
  async function save(e) {
    e.preventDefault()
    if (busy || checking) return
    if (!d.fromDate || !d.toDate || d.toDate < d.fromDate)
      return toast.error('Choose a valid date range')
    const body = {
      fromDate: flip(d.fromDate),
      toDate: flip(d.toDate),
      status: d.status,
      ...(d.id ? { id: d.id } : {}),
    }
    if (kind === 'Group') {
      if (!d.groupType || !d.groupId || !(d.discount > 0))
        return toast.error('Select a group and enter a positive discount')
      Object.assign(body, {
        groupType: +d.groupType,
        groupId: +d.groupId,
        discount: +d.discount,
      })
    } else {
      if (!d.productId) return toast.error('Select a product')
      Object.assign(body, { productId: d.productId, variantId: d.variantId })
      if (kind === 'Purchase') {
        if (
          Number(d.salePrice) > 0 &&
          d.discounts.some((x) => Number(x.salePrice) > Number(d.salePrice))
        )
          return toast.error('Offer price cannot exceed the product sale price')
        if (
          !d.discounts.length ||
          d.discounts.some((x) => !(x.purchaseQty > 0 && x.salePrice > 0)) ||
          new Set(d.discounts.map((x) => +x.purchaseQty)).size !==
            d.discounts.length
        )
          return toast.error(
            'Enter unique positive quantities and positive sale prices'
          )
        body.discounts = d.discounts.map((x) => ({
          ...(d.id ? { id: x.id || null } : {}),
          purchaseQty: +x.purchaseQty,
          salePrice: +x.salePrice,
        }))
      } else {
        if (
          !(d.purchaseQty > 0) ||
          !(d.freeQty > 0 || d.discountPercentage > 0 || d.discountValue > 0) ||
          (d.discountPercentage > 0 && d.discountValue > 0) ||
          Boolean(Number(d.freeProductId)) !== d.freeQty > 0 ||
          (d.freeQty > 0 && !d.freeVariantId)
        )
          return toast.error(
            'Enter purchase quantity and a free item with quantity, a percentage or a fixed discount. Choose only one monetary discount.'
          )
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
    setMatches((list) =>
      list.map((x) =>
        x.id === d.id
          ? {
              ...x,
              discounts: x.discounts.filter((t) => t.id !== row.id || !row.id),
            }
          : x
      )
    )
    update({ discounts: d.discounts.filter((x) => x !== row) })
  }
  return (
    <form onSubmit={save}>
      <h3 className="mb-3">
        {d.id ? 'Edit' : 'Create'} {title.slice(0, -1)}
      </h3>
      {checking && <p role="status">Checking existing offers…</p>}
      {matches.length > 0 && (
        <div className="retail-panel mb-4 space-y-2">
          <p role="status">
            {d.id
              ? 'Existing offer loaded. Saving updates this offer.'
              : 'Existing offers found. Choose one to edit or create a separate offer.'}
          </p>
          <select
            className="retail-input"
            aria-label="Existing offers"
            value={d.id || ''}
            onChange={(e) => {
              const match = matches.find((x) => String(x.id) === e.target.value)
              set(discountDraft({ ...selected, ...match }))
            }}
          >
            <option value="">New offer for this product</option>
            {matches.map((row) => (
              <option key={row.id} value={row.id}>
                {row.fromDate} – {row.toDate} ·{' '}
                {kind === 'Item'
                  ? offerText(row)
                  : row.discounts
                      ?.map((x) => x.purchaseQty + ' @ ₹' + x.salePrice)
                      .join(', ')}
              </option>
            ))}
          </select>
        </div>
      )}
      <fieldset
        disabled={busy || checking}
        className="grid gap-4 md:grid-cols-3"
      >
        {kind === 'Group' ? (
          <>
            <GroupSelect value={d} change={update} />
            {field('discount', 'Discount %', 100)}
          </>
        ) : (
          <Product
            label="Product"
            name={d.productFullName}
            detail={d}
            choose={chooseProduct}
          />
        )}
        {kind === 'Item' && (
          <>
            {field('purchaseQty', 'Purchase quantity')}
            <Product
              label="Free product"
              name={d.freeProductFullName}
              detail={{
                packSize: d.freePackSize,
                productCode: d.freeProductCode,
                mrp: d.freeMrp,
                salePrice: d.freeSalePrice,
              }}
              choose={(p) =>
                update({
                  freeProductId: p.productId,
                  freeVariantId: p.variantId,
                  freeProductFullName: p.productFullName,
                  freePackSize: p.packSize,
                  freeProductCode: p.productCode,
                  freeSalePrice: p.salePrice,
                  freeMrp: p.mrp,
                  freeQty: '',
                })
              }
            />
            {field('freeQty', 'Free quantity')}
            {field('discountPercentage', 'Discount %', 100)}
            {field('discountValue', 'Discount amount')}
          </>
        )}
        <Field
          label="From"
          type="date"
          value={d.fromDate}
          onChange={(fromDate) => update({ fromDate })}
        />
        <Field
          label="To"
          type="date"
          value={d.toDate}
          onChange={(toDate) => update({ toDate })}
        />
        <StatusField
          value={d.status}
          onChange={(status) => update({ status })}
        />
        {kind === 'Purchase' && (
          <div className="col-span-full">
            {d.discounts.map((row, i) => (
              <div key={i} className="flex items-end gap-3 mb-3">
                {['purchaseQty', 'salePrice'].map((k) => (
                  <Field
                    key={k}
                    label={
                      k === 'salePrice' ? 'Sale price' : 'Purchase quantity'
                    }
                    type="number"
                    step="any"
                    value={row[k]}
                    onChange={(v) =>
                      update({
                        discounts: d.discounts.map((x) =>
                          x === row ? { ...x, [k]: v } : x
                        ),
                      })
                    }
                  />
                ))}
                <button type="button" onClick={() => remove(row)}>
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="retail-button"
              onClick={() => update({ discounts: [...d.discounts, {}] })}
            >
              Add price
            </button>
          </div>
        )}
        <div className="col-span-full flex gap-3">
          <button className="retail-primary">
            {d.id ? 'Update' : 'Save'} discount
          </button>
          <button type="button" className="retail-button" onClick={close}>
            Cancel
          </button>
        </div>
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
  return (
    <PromotionPage
      {...list}
      title={title}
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
      onExport={() => exportRows(kind + '-discounts.csv', list.rows)}
    >
      <PromotionTable
        rows={list.rows}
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
        columns={[
          kind === 'Group'
            ? { label: 'Group', key: 'groupName' }
            : { label: 'Product', key: 'productFullName' },
          {
            label: 'Offer',
            render: (r) =>
              kind === 'Group'
                ? r.discount + '%'
                : kind === 'Purchase'
                ? r.discounts
                    ?.map((x) => x.purchaseQty + ' @ ' + x.salePrice)
                    .join(', ') || 'View prices'
                : offerText(r),
          },
          { label: 'From', key: 'fromDate' },
          { label: 'To', key: 'toDate' },
          {
            label: 'Status',
            render: (r) => (Number(r.status) ? 'Active' : 'Inactive'),
          },
        ]}
      />
    </PromotionPage>
  )
}
