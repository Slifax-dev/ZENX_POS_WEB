import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import {
  Barcode,
  Plus,
  Pencil,
  Trash2,
  Check,
  Package,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import {
  active,
  result,
  useData,
  useAction,
  money,
} from '../dashboard/operations'
import { Status, Table } from '../dashboard/Tables'
import {
  formatPackSizeWithUnit,
  stripUnitTypeFromPackSize,
} from '../dashboard/productDisplay'
import {
  controls,
  emptyVariant,
  targets,
  filters,
  margin,
  norm,
  nextCode,
  priceChange,
  variantRows,
  variantBody,
  productDetails,
  sourceBody,
} from './productModel'
import QuickAddMasterModal from '../components/QuickAddMasterModal'
import { masters, selectMaster } from '../components/productMasters'
import { ProductPurchaseSection } from '../purchase/ProductSourcing'
import { usePurchaseData, fromServer } from '../purchase/productSourcingData'
import AiButton from '../ai/AiButton'
import BarcodeScanner from '../components/BarcodeScanner'

const titles = {
  basic: 'Basic Details',
  variant: 'Variant & Pricing',
  billing: 'Billing Controls',
  purchase: 'Purchase & Suppliers',
}
const hints = {
  allowWeighingScale: 'Read the quantity from a weighing scale',
  allowDecimals: 'Sell fractional quantities such as 0.5',
  allowDiscount: 'Cashier can give a discount on this item',
  allowPriceOverride: 'Cashier can change the price at billing',
}
// The billing section offers the same controls as the app.
const shownControls = [
  'allowWeighingScale',
  'allowDecimals',
  'allowDiscount',
  'allowPriceOverride',
]
const pricePairs = {
  basicCost: 'Basic Cost',
  costPrice: 'Cost Price',
  mrp: 'MRP',
  salePrice: 'Sale Price',
  wholeSalePrice: 'WS Price',
}

function ImagePicker({ file, change, original, removed }) {
  const image = useRef(null)
  const input = useRef(null)
  const shown = !!file || (!!original && !removed)
  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : removed ? '' : original
    if (url) image.current.src = url
    else image.current.removeAttribute('src')
    return () => {
      if (file) URL.revokeObjectURL(url)
    }
  }, [file, original, removed])
  return (
    <div className="product-field">
      <span>Product Image</span>
      <div className="image-row">
        <button
          type="button"
          className="image-choose"
          onClick={() => input.current.click()}
        >
          <span>
            {file?.name ||
              (shown ? String(original).split('/').pop() : 'Choose Image')}
          </span>
          <Upload />
        </button>
        <span className="image-preview" hidden={!shown}>
          <img ref={image} alt="Product preview" />
          <button
            type="button"
            aria-label="Remove product image"
            onClick={() => {
              input.current.value = ''
              change(null)
            }}
          >
            <X />
          </button>
        </span>
      </div>
      <input
        hidden
        type="file"
        ref={input}
        aria-label="Product Image"
        accept=".png,.jpg,.jpeg,.webp"
        onChange={(e) => {
          const f = e.target.files[0]
          if (!f) return
          if (!/\.(png|jpe?g|webp)$/i.test(f.name)) {
            e.target.value = ''
            return toast.error('Choose a PNG, JPG or WebP image.')
          }
          if (f.size > 2 * 1024 * 1024) {
            e.target.value = ''
            return toast.error('Product image must be 2 MB or smaller.')
          }
          change(f)
        }}
      />
    </div>
  )
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div className="product-field">
      <span>{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {options.map(([key, text]) => (
          <button
            type="button"
            key={key}
            aria-pressed={String(value) === String(key)}
            onClick={() => onChange(key)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

function MasterPicker({
  field,
  query,
  value,
  onChange,
  onAdd,
  required,
  disabled,
  fallback,
}) {
  // null while closed; otherwise the search text typed so far.
  const [term, set] = useState(null)
  const [at, move] = useState(0)
  const [title, , key] = masters[field]
  const list = query.data?.[key] || []
  const name = field.slice(0, -2) + 'Name'
  const current =
    list.find((r) => String(r.id) === String(value))?.[name] ||
    (value ? fallback || String(value) : '')
  const open = term !== null
  const found = open
    ? list.filter((r) => norm(r[name]).includes(norm(term)))
    : []
  // The first option adds a new master, as in the app.
  const options = [null, ...found]
  const off = disabled || query.loading
  function choose(row) {
    set(null)
    if (row) onChange(row.id)
    else onAdd()
  }
  function show() {
    if (open) return
    set('')
    move(0)
  }
  return (
    <div>
      <label htmlFor={field}>
        {title}
        {required ? ' *' : ''}
      </label>
      <div className="combo mt-1">
        <input
          id={field}
          name={field}
          role="combobox"
          aria-expanded={open}
          aria-controls={field + '-list'}
          aria-activedescendant={open ? field + '-option-' + at : undefined}
          disabled={off}
          autoComplete="off"
          placeholder={open && current ? current : 'Select ' + title}
          value={open ? term : current}
          onFocus={show}
          onClick={show}
          onBlur={() => set(null)}
          onChange={(e) => {
            set(e.target.value)
            move(e.target.value ? 1 : 0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (!open) return show()
              const step = e.key === 'ArrowDown' ? 1 : -1
              const nextAt = (at + step + options.length) % options.length
              move(nextAt)
              document
                .getElementById(field + '-option-' + nextAt)
                ?.scrollIntoView({ block: 'nearest' })
            } else if (e.key === 'Enter' && open) {
              e.preventDefault()
              if (at < options.length) choose(options[at])
            } else if (e.key === 'Escape') set(null)
          }}
        />
        {value && !off ? (
          <button
            type="button"
            className="combo-icon"
            aria-label={'Clear ' + title}
            onClick={() => {
              set(null)
              onChange(null)
            }}
          >
            <X />
          </button>
        ) : (
          <ChevronDown className="combo-icon" aria-hidden="true" />
        )}
        {open && (
          <div
            className="combo-list"
            role="listbox"
            id={field + '-list'}
            aria-label={title}
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((row, i) => (
              <button
                type="button"
                role="option"
                tabIndex={-1}
                id={field + '-option-' + i}
                key={row ? row.id : 'add'}
                className={row ? '' : 'combo-add'}
                aria-selected={!!row && String(row.id) === String(value)}
                data-at={i === at || undefined}
                onMouseEnter={() => move(i)}
                onClick={() => choose(row)}
              >
                {row ? (
                  row[name]
                ) : (
                  <>
                    <Plus />
                    Add {title}
                  </>
                )}
              </button>
            ))}
            {!found.length && <p>No matches</p>}
          </div>
        )}
      </div>
      <Status query={query} />
    </div>
  )
}

async function checkEAN(body, previous) {
  if (!body.eanCode || norm(previous?.eanCode) === norm(body.eanCode)) return
  let response
  try {
    response = await postMethod(api.zenxposSearchEANCode, {
      searchStr: body.eanCode,
    })
  } catch (e) {
    if ([404, 422].includes(e.response?.status)) return
    throw e
  }
  const list = Array.isArray(response?.data) ? response.data : []
  if (
    list.some(
      (r) =>
        norm(r.eanCode ?? r.ean_code ?? r.eanNo ?? r.ean) ===
          norm(body.eanCode) &&
        (!previous?.variantId ||
          String(previous.variantId) !== String(r.variantId ?? r.id))
    )
  )
    throw Error('This EAN code already exists.')
}

export default function NewProductScreen({
  editData,
  purchaseLocked,
  onClose,
}) {
  const original = editData?.productDetails || {}
  const id = original.id
  const ai = useSelector((s) => s.auth.user?.aiEnabled) !== false
  const [form, setForm] = useState({ status: 1, ...original })
  const [billing, setBilling] = useState(() =>
    Object.fromEntries(
      Object.keys(controls).map((k) => [
        k,
        Number(editData?.productControl?.[k]) === 1 ? 1 : 0,
      ])
    )
  )
  const [file, setFile] = useState(null)
  const [removed, remove] = useState(false)
  const [rows, setRows] = useState(() =>
    variantRows(editData, original.unitTypeName)
  )
  const [draft, setDraft] = useState(emptyVariant)
  const [dirty, setDirty] = useState(false)
  const [index, choose] = useState(-1)
  const [quick, setQuick] = useState('')
  const [scan, setScan] = useState(false)
  const [open, setOpen] = useState({})
  const [purchase, setPurchase] = useState(null)
  const [stale, setStale] = useState(false)
  const [changed, setChanged] = useState(false)
  const { busy, run } = useAction()
  const preview = useData(
    api.zenxposGetProductCodePreview,
    id ? { productId: id } : {}
  )
  const lookups = {
    categoryId: useData(api.zenxposGetCategories, active),
    subCategoryId: useData(
      form.categoryId ? api.zenxposGetSubCategories : null,
      { ...active, categoryId: form.categoryId }
    ),
    brandId: useData(api.zenxposGetBrands, active),
    unitTypeId: useData(api.zenxposGetUnitTypes, active),
    taxId: useData(api.zenxposGetTaxes, active),
    colourId: useData(api.zenxposGetColours, active),
    sizeId: useData(api.zenxposGetSizes, active),
  }
  const source = usePurchaseData(
    id && !purchaseLocked ? 'product-sourcing/' + id : null
  )
  const sourcing = purchase || fromServer(source.data)
  const unit =
    lookups.unitTypeId.data?.unitTypes?.find(
      (r) => String(r.id) === String(form.unitTypeId)
    )?.unitTypeName ||
    original.unitTypeName ||
    ''
  const rate =
    lookups.taxId.data?.taxes?.find((r) => String(r.id) === String(form.taxId))
      ?.taxPercent ??
    (String(original.taxId) === String(form.taxId)
      ? original.taxPercent
      : undefined)
  const productCode = original.productCode || preview.data?.productCode || ''
  const code =
    index >= 0 ? draft.variantCode : nextCode(preview.data?.variantCode, rows)
  const steps = Object.keys(titles).filter(
    (k) => k !== 'purchase' || !purchaseLocked
  )
  const all = steps.every((k) => open[k])
  const basicComplete = Number(
    Boolean(
      productCode &&
        form.productShortName?.trim() &&
        form.productFullName?.trim().length >= 3 &&
        form.categoryId &&
        form.unitTypeId &&
        form.taxId &&
        /^\d{2,8}$/.test(form.hsnCode)
    )
  )
  const completed = basicComplete + Number(rows.length > 0)
  const enabled = shownControls.filter((k) => billing[k]).length
  const done = {
    basic: basicComplete,
    variant: rows.length > 0,
    billing: !!id,
    purchase:
      sourcing.suppliers.length > 0 ||
      Object.values(sourcing.rows).some(
        (v) =>
          v.purchaseUnit ||
          Number(v.minStock) > 0 ||
          Number(v.maxStock) > 0 ||
          Number(v.conversion) > 1
      ),
  }
  const summaries = {
    basic:
      [
        form.productShortName,
        lookups.categoryId.data?.categories?.find(
          (c) => String(c.id) === String(form.categoryId)
        )?.categoryName,
        rate != null ? 'GST ' + rate + '%' : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'Name, category, unit, HSN and tax',
    variant: rows.length
      ? rows.length + ' variant' + (rows.length === 1 ? '' : 's') + ' added'
      : 'Add at least one variant with pack size and prices',
    billing: enabled + ' of ' + shownControls.length + ' controls turned on',
    purchase:
      sourcing.suppliers.length + ' suppliers · Stock limits and conversion',
  }
  const [activeStep, setActiveStep] = useState('basic')
  function badge(k) {
    return (
      <span className={'step-number' + (done[k] ? ' is-done' : '')}>
        {done[k] ? <Check aria-label="Complete" /> : steps.indexOf(k) + 1}
      </span>
    )
  }
  function focus(key) {
    setActiveStep(key)
    setOpen({ [key]: true })
    requestAnimationFrame(() =>
      document
        .getElementById('product-' + key)
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    )
  }
  function patch(data) {
    setChanged(true)
    setForm((p) => ({ ...p, ...data }))
  }
  function variant(data) {
    setDirty(true)
    setDraft((p) => ({ ...p, ...data }))
  }
  function select(key, value) {
    if (key === 'sizeId' || key === 'colourId') variant({ [key]: value })
    else
      patch({
        [key]: value,
        ...(key === 'categoryId' && String(value) !== String(form.categoryId)
          ? { subCategoryId: null }
          : {}),
      })
  }
  function picker(field, required = false) {
    const data = field === 'sizeId' || field === 'colourId' ? draft : form
    return (
      <MasterPicker
        field={field}
        required={required}
        query={lookups[field]}
        disabled={field === 'subCategoryId' && !form.categoryId}
        value={data[field]}
        fallback={data[field.slice(0, -2) + 'Name']}
        onChange={(value) => select(field, value)}
        onAdd={() => setQuick(field)}
      />
    )
  }
  function section(key, children) {
    return (
      <section id={'product-' + key} className="product-section">
        <button
          className="product-heading"
          aria-expanded={!!open[key]}
          onClick={() => {
            setActiveStep(key)
            setOpen({ ...open, [key]: !open[key] })
          }}
        >
          {badge(key)}
          <span className="section-copy">
            <strong>{titles[key]}</strong>
            <small>{summaries[key]}</small>
          </span>
          <span className={'section-state' + (done[key] ? ' is-done' : '')}>
            {done[key]
              ? 'Completed'
              : key === 'purchase'
              ? 'Optional'
              : 'Pending'}
          </span>
          <ChevronDown className={open[key] ? 'rotate-180' : ''} />
        </button>
        <div hidden={!open[key]} className="product-body">
          {children}
        </div>
      </section>
    )
  }
  async function applyAI(data) {
    const fields = {
      productFullName: data.fullName,
      productShortName: data.shortName,
      subCategoryId: null,
    }
    for (const key of [
      'categoryId',
      'subCategoryId',
      'brandId',
      'unitTypeId',
      'taxId',
    ]) {
      const item = data[masters[key][3]]
      if (!item) continue
      fields[key] = await selectMaster(key, item, fields.categoryId)
      lookups[key].refresh()
    }
    if (data.hsn) fields.hsnCode = String(data.hsn)
    patch(fields)
    if (data.packSize && !draft.packSize) variant({ packSize: data.packSize })
    focus('basic')
  }
  function resetVariant(i = -1) {
    choose(i)
    setDraft(i < 0 ? emptyVariant : { ...rows[i] })
    setDirty(false)
  }
  function switchVariant(i) {
    if (dirty && !confirm('Discard unsaved variant changes?')) return
    resetVariant(i)
    focus('variant')
  }
  async function reload() {
    const data = await result(
      postMethod(api.zenxposGetProductByID, { productId: id })
    )
    if (!Array.isArray(data?.variants))
      throw Error('Reload product details before continuing.')
    setRows(variantRows(data, data.productDetails?.unitTypeName || unit))
    setStale(false)
  }
  function removeVariant(row, i) {
    if (dirty || stale || busy) return
    if (id) {
      if (
        !Number.isSafeInteger(Number(row.variantId)) ||
        Number(row.variantId) <= 0
      )
        return toast.error('Reload the product to find this variant.')
      if (rows.length === 1)
        return toast.error('A product must have at least one variant.')
      if (Number(row.variantQty ?? 0) !== 0)
        return toast.error(
          'This variant has stock. Reconcile the quantity before deleting it.'
        )
    }
    if (
      !confirm(
        id
          ? 'Delete ' +
              row.variantCode +
              ' (' +
              row.packSize +
              ') from ' +
              original.productFullName +
              '? This takes effect immediately.'
          : 'Remove this unsaved variant?'
      )
    )
      return
    run(async () => {
      if (id)
        await result(
          postMethod(api.zenxposDeleteVariant, {
            variantId: Number(row.variantId),
          })
        )
      setRows((current) => current.filter((_, j) => j !== i))
      resetVariant()
      if (purchase) {
        const next = { ...purchase.rows }
        delete next[row.variantId || row.variantCode]
        setPurchase({ ...purchase, rows: next })
      }
      if (id) {
        setStale(true)
        preview.refresh()
        source.refresh()
        toast.success('Variant deleted')
        await reload()
      } else setChanged(true)
    })
  }
  function saveVariant() {
    run(async () => {
      if (
        !form.taxId ||
        !form.unitTypeId ||
        !unit ||
        lookups.unitTypeId.loading
      ) {
        focus('basic')
        throw Error('Select unit type and GST first.')
      }
      const body = variantBody(
        { ...draft, variantCode: code },
        unit,
        rows,
        index
      )
      await checkEAN(body, rows[index])
      if (id) {
        const update = index >= 0
        await result(
          postMethod(
            update ? api.zenxposUpdateVariant : api.zenxposAddVariant,
            {
              ...body,
              ...(update
                ? { variantId: rows[index].variantId }
                : { productId: id }),
            }
          )
        )
        resetVariant()
        setStale(true)
        preview.refresh()
        await reload()
      } else {
        const next = rows.filter((_, i) => i !== index)
        next.push({
          ...body,
          packSize:
            stripUnitTypeFromPackSize(body.packSize, unit) || draft.packSize,
        })
        setRows(next.sort((a, b) => a.priority - b.priority))
        resetVariant()
        setChanged(true)
      }
      toast.success('Variant saved')
    })
  }
  function save() {
    run(async () => {
      if (dirty) {
        focus('variant')
        throw Error('Save or clear the variant changes first.')
      }
      let details
      try {
        details = productDetails({ ...form, productCode }, id, removed)
      } catch (e) {
        focus('basic')
        throw e
      }
      if (!rows.length) {
        focus('variant')
        throw Error('Save at least one variant first.')
      }
      if (purchase) {
        try {
          sourceBody(purchase, rows)
        } catch (e) {
          focus('purchase')
          throw e
        }
      }
      const names = await result(
        postMethod(api.zenxposGetProducts, {
          ...filters,
          searchStr: details.productFullName,
        })
      )
      if (
        names?.products?.some(
          (r) =>
            norm(r.productFullName || r.fullName) ===
              norm(details.productFullName) &&
            (!id || String(r.productId ?? r.id) !== String(id))
        )
      ) {
        focus('basic')
        throw Error('Product full name already exists.')
      }
      const fd = new FormData()
      fd.append('productDetails', JSON.stringify(details))
      if (file) fd.append('productImage', file)
      let savedId = id,
        created
      if (id) {
        await result(postMethod(api.zenxposUpdateProduct, fd))
        try {
          await result(
            postMethod(api.zenxposUpdateProductControls, {
              productId: id,
              ...billing,
            })
          )
        } catch {
          throw Error(
            'Product details saved. Billing controls failed. Retry Update Product.'
          )
        }
      } else {
        fd.append(
          'productControl',
          JSON.stringify({ productId: null, ...billing })
        )
        fd.append(
          'variants',
          JSON.stringify(
            rows.map((v, i) => ({
              ...variantBody(v, unit, rows, i),
              variantId: 0,
            }))
          )
        )
        const data = await result(postMethod(api.zenxposAddProduct, fd))
        savedId = data?.productId
        created = data?.variants || []
      }
      if (purchase && !purchaseLocked) {
        try {
          if (!savedId) throw Error('Missing product ID')
          await result(
            postMethod(
              'api/purchase/product-sourcing/' + savedId,
              sourceBody(purchase, rows, created)
            )
          )
        } catch {
          toast.warning(
            'Product saved. Reopen the product to retry purchase settings.'
          )
          onClose()
          return
        }
      }
      toast.success(id ? 'Product updated' : 'Product created')
      onClose()
    })
  }
  function priceField(key) {
    return (
      <label key={key}>
        {pricePairs[key]} *
        <span className="affix">
          <i>₹</i>
          <input
            name={key}
            inputMode="decimal"
            maxLength={10}
            value={draft[key] ?? ''}
            placeholder="0.00"
            onChange={(e) => {
              const value = e.target.value
              if (!/^\d*\.?\d*$/.test(value)) return
              if (key === 'costPrice' || key === 'basicCost') {
                if (!form.taxId || rate == null) {
                  focus('basic')
                  toast.error('Select GST before entering costs.')
                  return
                }
                variant(priceChange(key, value, rate))
              } else variant({ [key]: value })
            }}
          />
        </span>
      </label>
    )
  }
  function next(key, text) {
    return (
      <div className="section-next">
        <button type="button" onClick={() => focus(key)}>
          {text}
          <ChevronRight />
        </button>
      </div>
    )
  }
  function status(value, change, label) {
    return (
      <label className="product-choice product-status">
        <span>
          {label}
          <small className="block">
            {Number(value) ? 'Active' : 'Inactive'}
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          checked={Number(value) === 1}
          onChange={(e) => change(Number(e.target.checked))}
        />
      </label>
    )
  }
  function close() {
    if (!(changed || dirty) || confirm('Discard unsaved product changes?'))
      onClose()
  }
  return (
    <section className="pos-page retail-panel products product-form">
      <div className="tools justify-between">
        <div className="product-title">
          <span>{id ? <Pencil /> : <Package />}</span>
          <div>
            <h2>{id ? 'Edit' : 'Add'} Product</h2>
            <small>
              {id
                ? 'Update product details, variants and controls'
                : 'Create or manage products'}
            </small>
          </div>
        </div>
        <div className="tools">
          {ai && (
            <AiButton name={form.productFullName || ''} onApply={applyAI} />
          )}
          <button className="product-back" disabled={busy} onClick={close}>
            <ChevronLeft /> Manage Products
          </button>
        </div>
      </div>
      <Status query={preview} />
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        <div className="product-steps" aria-label="Product sections">
          {steps.map((k) => (
            <button
              key={k}
              aria-current={activeStep === k ? 'step' : undefined}
              onClick={() => focus(k)}
            >
              {badge(k)}
              {titles[k]}
            </button>
          ))}
          <button
            onClick={() =>
              setOpen(Object.fromEntries(steps.map((k) => [k, !all])))
            }
          >
            {all ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
        {section(
          'basic',
          <>
            <div className="product-grid four">
              <label>
                Product Code *
                <input readOnly value={productCode} />
              </label>
              {['productShortName', 'productFullName'].map((key, i) => (
                <label key={key}>
                  {i ? 'Full' : 'Short'} Name *
                  <input
                    name={key}
                    placeholder={
                      'Enter product ' + (i ? 'full' : 'short') + ' name'
                    }
                    value={form[key] ?? ''}
                    onChange={(e) =>
                      patch({
                        [key]: e.target.value.replace(/[^a-z0-9 ]/gi, ''),
                      })
                    }
                  />
                </label>
              ))}
              {picker('categoryId', true)}
              {picker('subCategoryId')}
              {picker('brandId')}
              {picker('unitTypeId', true)}
              <label>
                QOH (Qty on Hand)
                <input readOnly value={form.qoh ?? 0} />
              </label>
              <label>
                HSN Code *
                <input
                  name="hsnCode"
                  placeholder="Enter HSN"
                  inputMode="numeric"
                  maxLength={8}
                  value={form.hsnCode ?? ''}
                  onChange={(e) =>
                    patch({ hsnCode: e.target.value.replace(/\D/g, '') })
                  }
                />
              </label>
              {picker('taxId', true)}
              <ImagePicker
                file={file}
                change={(f) => {
                  setFile(f)
                  remove(!f)
                  setChanged(true)
                }}
                removed={removed}
                original={original.productImage}
              />
              <Segmented
                label="Status *"
                options={[
                  [1, 'Active'],
                  [0, 'In-Active'],
                ]}
                value={Number(form.status)}
                onChange={(status) => patch({ status })}
              />
            </div>
            {next('variant', 'Continue to Variant & Pricing')}
          </>
        )}
        {section(
          'variant',
          <>
            {rows.length > 0 && (
              <>
                <div className="sub-heading">
                  <div>
                    <h3>Variants Added</h3>
                    <small>Tap a variant to edit it, or add a new one</small>
                  </div>
                  <span className="count">{rows.length}</span>
                </div>
                <div className="variant-cards" aria-label="Select variant">
                  <button
                    className="variant-new"
                    aria-pressed={index < 0}
                    disabled={stale}
                    onClick={() => switchVariant(-1)}
                  >
                    <Plus />
                    New Variant
                  </button>
                  {rows.map((v, i) => (
                    <button
                      className="variant-card"
                      key={v.variantId || v.variantCode}
                      aria-pressed={i === index}
                      disabled={stale}
                      onClick={() => switchVariant(i)}
                    >
                      <span>
                        <strong>
                          {i + 1}. {formatPackSizeWithUnit(v.packSize, unit)}
                        </strong>
                        <Pencil />
                        <i
                          className={Number(v.status) ? 'active' : ''}
                          title={Number(v.status) ? 'Active' : 'Inactive'}
                        />
                      </span>
                      <small>
                        CP {money(v.costPrice)} · MRP {money(v.mrp)} · SP{' '}
                        {money(v.salePrice)}
                      </small>
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="sub-heading">
              <div>
                <h3>
                  {index < 0 ? 'New Variant' : 'Editing Variant #' + (index + 1)}
                </h3>
                <small>
                  Fill the details and press{' '}
                  {index < 0 ? 'Save Variant' : 'Update Variant'}
                  {id ? '. It updates this product immediately.' : ''}
                </small>
              </div>
              {index >= 0 && (
                <button disabled={stale} onClick={() => switchVariant(-1)}>
                  <Plus />
                  Add New Variant
                </button>
              )}
            </div>
            {stale && (
              <button onClick={() => run(reload)}>
                Retry loading updated variants
              </button>
            )}
            <div className="product-grid four">
              <label>
                Variant Code *
                <input readOnly value={code || ''} />
              </label>
              <label>
                Barcode / EAN
                <span className="flex gap-1">
                  <input
                    name="eanCode"
                    placeholder="Enter barcode or EAN"
                    value={draft.eanCode ?? ''}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.preventDefault()
                    }}
                    onChange={(e) => variant({ eanCode: e.target.value })}
                  />
                  <button
                    aria-label="Scan barcode"
                    onClick={() => setScan(true)}
                  >
                    <Barcode />
                  </button>
                </span>
              </label>
              <label>
                Pack Size / Name *
                <span className="affix">
                  <input
                    name="packSize"
                    placeholder="Enter Pack Size"
                    maxLength={40}
                    value={draft.packSize ?? ''}
                    onChange={(e) =>
                      variant({
                        packSize: e.target.value.replace(/[^A-Za-z0-9. ]/g, ''),
                      })
                    }
                  />
                  <b>{unit}</b>
                </span>
              </label>
              {picker('sizeId')}
              {picker('colourId')}
              {priceField('basicCost')}
              {priceField('costPrice')}
              {priceField('mrp')}
              {priceField('salePrice')}
              {priceField('wholeSalePrice')}
              <label>
                Variant Qty
                <input readOnly value={draft.variantQty ?? 0} />
              </label>
              <label>
                Priority *
                <input
                  name="priority"
                  value={draft.priority ?? ''}
                  onChange={(e) =>
                    variant({ priority: e.target.value.replace(/\D/g, '') })
                  }
                />
              </label>
              <label>
                Margin %
                <span className="affix">
                  <input readOnly value={margin(draft)} />
                  <b>%</b>
                </span>
              </label>
              <Segmented
                label="Margin On *"
                options={Object.keys(targets).map((k) => [
                  k,
                  k.replace(' Price', ''),
                ])}
                value={draft.marginOn}
                onChange={(marginOn) => variant({ marginOn })}
              />
              {status(
                draft.status,
                (status) => variant({ status }),
                'Variant Status'
              )}
              <button
                className="variant-save"
                disabled={stale || !code}
                onClick={saveVariant}
              >
                <Check />
                {index >= 0 ? 'Update Variant' : 'Save Variant'}
              </button>
            </div>
            {rows.length > 0 && (
              <>
                <div className="sub-heading">
                  <div>
                    <h3>All Variants</h3>
                  </div>
                  <span className="count">{rows.length}</span>
                </div>
                <Table
                  columns={{
                    serial: 'S.No',
                    variantCode: 'Variant Code',
                    eanCode: 'EAN Code',
                    variantQty: 'Variant Qty',
                    packSize: 'Pack Size',
                    costPrice: 'CP',
                    mrp: 'MRP',
                    salePrice: 'SP',
                    priority: 'Priority',
                    status: 'Status',
                  }}
                  rows={rows.map((v, i) => ({
                    ...v,
                    serial: i + 1,
                    variantQty: v.variantQty ?? 0,
                    packSize: formatPackSizeWithUnit(v.packSize, unit),
                    costPrice: money(v.costPrice),
                    salePrice: money(v.salePrice),
                    mrp: money(v.mrp),
                    status: Number(v.status) ? 'Active' : 'In-Active',
                  }))}
                  actions={(row, i) => (
                    <>
                      <button
                        disabled={stale}
                        onClick={() => switchVariant(i)}
                        aria-label={'Edit ' + row.variantCode}
                      >
                        <Pencil />
                      </button>
                      <button
                        className="variant-remove"
                        disabled={dirty || stale}
                        aria-label={
                          (id ? 'Delete ' : 'Remove ') + row.variantCode
                        }
                        title={
                          dirty
                            ? 'Save or clear variant changes first'
                            : id
                            ? 'Delete variant'
                            : 'Remove variant'
                        }
                        onClick={() => removeVariant(row, i)}
                      >
                        <Trash2 />
                      </button>
                    </>
                  )}
                />
              </>
            )}
            {next('billing', 'Continue to Billing Controls')}
          </>
        )}
        {section(
          'billing',
          <>
            <small>Choose how this product behaves at billing</small>
            <div className="product-grid control-grid">
              {shownControls.map((key) => (
                <label className="product-choice" key={key}>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={!!billing[key]}
                    onChange={(e) => {
                      setBilling({
                        ...billing,
                        [key]: Number(e.target.checked),
                      })
                      setChanged(true)
                    }}
                  />
                  <span>
                    {controls[key]}
                    <small className="block">{hints[key]}</small>
                  </span>
                </label>
              ))}
            </div>
            {!purchaseLocked &&
              next('purchase', 'Continue to Purchase & Suppliers')}
          </>
        )}
        {!purchaseLocked &&
          section(
            'purchase',
            <>
              <Status query={source} />
              {(!id || source.data) && (open.purchase || purchase) && (
                <ProductPurchaseSection
                  productId={id}
                  rows={rows}
                  source={sourcing}
                  unit={unit}
                  change={(value) => {
                    setPurchase(value)
                    setChanged(true)
                  }}
                />
              )}
            </>
          )}
        <div className="tools product-footer">
          <div className="product-progress">
            <progress
              className="w-full"
              aria-label="Product progress"
              max={2}
              value={completed}
            />
            <small>{completed} of 2 required sections complete</small>
          </div>
          <button
            className="primary"
            disabled={stale || !productCode || (!!id && dirty)}
            onClick={save}
          >
            <Check />
            {busy ? 'Saving…' : id ? 'Update Product' : 'Save Product'}
          </button>
        </div>
      </fieldset>
      {quick && (
        <QuickAddMasterModal
          field={quick}
          categoryId={form.categoryId}
          onClose={() => setQuick('')}
          onCreated={(value) => {
            lookups[quick].refresh()
            select(quick, value)
            setQuick('')
          }}
        />
      )}
      {scan && (
        <BarcodeScanner
          close={() => setScan(false)}
          onRead={(value) => {
            variant({ eanCode: value })
            setScan(false)
          }}
        />
      )}
    </section>
  )
}
