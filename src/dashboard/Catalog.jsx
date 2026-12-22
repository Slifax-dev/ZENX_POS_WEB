import { formatPackSizeWithUnit } from './productDisplay'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { useAction, useData, result, active } from './operations'
import { Table, Status, Pager } from './Tables'

const config = {
  ProductScreen: {
    list: api.zenxposGetProducts,
    key: 'products',
    detail: api.zenxposGetProductByID,
    title: 'product',
    columns: {
      productCode: 'Code',
      variantCode: 'Variant',
      eanCode: 'EAN',
      productFullName: 'Product',
      categoryName: 'Category',
      taxName: 'Tax',
      hsnCode: 'HSN',
      qoh: 'Stock',
      salePrice: 'Price',
      mrp: 'MRP',
    },
  },
  CustomerScreen: {
    list: api.zenxposGetCustomers,
    key: 'customers',
    detail: api.zenxposGetCustomerById,
    title: 'customer',
    columns: {
      customerName: 'Name',
      mobile: 'Mobile',
      city: 'City',
      type: 'Type',
      discount: 'Discount %',
    },
  },
  ExpensesHeadScreen: {
    list: api.zenxposGetExpenseHeads,
    key: 'expenseHeads',
    detail: api.zenxposGetExpenseHeadById,
    title: 'expense head',
    columns: { expenseHead: 'Expense head' },
  },
}
const controls = {
  allowWeighingScale: 'Weighing scale',
  allowDecimals: 'Decimals',
  allowDiscount: 'Discount',
  allowPriceOverride: 'Price override',
  kotRequired: 'KOT',
  kit: 'Kit',
}
function VariantFields({ variant = {}, code }) {
  const sizes = useData(api.zenxposGetSizes, active)
  const colours = useData(api.zenxposGetColours, active)
  const loading = [sizes, colours].find((q) => q.loading || q.error)
  return (
    <>
      <h3 className="w-full">Variant</h3>
      <label>
        Variant code
        <input
          name="variantCode"
          required
          defaultValue={variant.variantCode || code}
        />
      </label>
      <label>
        EAN
        <input name="eanCode" defaultValue={variant.eanCode} />
      </label>
      <label>
        Pack size
        <input
          required
          name="packSize"
          defaultValue={variant.packSize || '1'}
        />
      </label>
      {loading ? (
        <Status query={loading} />
      ) : (
        <>
          <label>
            Size
            <select name="sizeId" defaultValue={variant.sizeId || ''}>
              <option value="">No size</option>
              {sizes.data?.sizes?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sizeName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Colour
            <select name="colourId" defaultValue={variant.colourId || ''}>
              <option value="">No colour</option>
              {colours.data?.colours?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.colourName}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {Object.entries({
        basicCost: 'Basic cost',
        costPrice: 'Cost price',
        mrp: 'MRP',
        salePrice: 'Sale price',
        wholeSalePrice: 'Wholesale price',
        priority: 'Priority',
      }).map(([k, label]) => (
        <label key={k}>
          {label}
          <input
            name={k}
            type="number"
            step={k === 'priority' ? 1 : '0.01'}
            min="0"
            required
            defaultValue={variant[k] ?? (k === 'priority' ? 1 : undefined)}
          />
        </label>
      ))}
      <label>
        Status
        <select name="variantStatus" defaultValue={variant.status ?? 1}>
          <option value="1">Active</option>
          <option value="0">Inactive</option>
        </select>
      </label>
    </>
  )
}
function variantPayload(f, unit) {
  if (f.sizeId === undefined || f.colourId === undefined)
    throw Error('Load size and colour options first.')
  const salePrice = Number(f.salePrice),
    costPrice = Number(f.costPrice),
    mrp = Number(f.mrp),
    wholeSalePrice = Number(f.wholeSalePrice)
  if ([salePrice, wholeSalePrice].some((n) => n < costPrice || n > mrp))
    throw Error('Sale and wholesale prices must be between cost and MRP.')
  const margin =
    mrp && costPrice ? (((mrp - costPrice) * 100) / mrp).toFixed(2) : '0.00'
  return {
    variantCode: f.variantCode.trim(),
    eanCode: f.eanCode.trim() || null,
    packSize: formatPackSizeWithUnit(f.packSize, unit),
    basicCost: Number(f.basicCost),
    costPrice,
    mrp,
    salePrice,
    wholeSalePrice,
    dineInPrice: salePrice,
    takeAwayPrice: salePrice,
    priority: Number(f.priority),
    status: Number(f.variantStatus),
    salonDuration: 0,
    marginOn: 'MRP',
    margin,
    sizeId: Number(f.sizeId) || null,
    colourId: Number(f.colourId) || null,
  }
}
function VariantEditor({ variant, record, done, cancel }) {
  const { busy, run } = useAction()
  const productId = record.productDetails.id
  const preview = useData(!variant.id && api.zenxposGetProductCodePreview, {
    productId,
  })
  function submit(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    run(async () => {
      const body = variantPayload(f, record.productDetails.unitTypeName)
      if (variant.id)
        await result(
          postMethod(api.zenxposUpdateVariant, {
            ...body,
            variantId: variant.id,
          })
        )
      else
        await result(postMethod(api.zenxposAddVariant, { ...body, productId }))
      toast.success('Variant saved')
      done()
    })
  }
  return (
    <fieldset disabled={busy}>
      <form onSubmit={submit}>
        <Status query={preview} />
        {!preview.loading && (
          <>
            <VariantFields variant={variant} code={preview.data?.variantCode} />
            <button className="primary">Save variant</button>
          </>
        )}
        <button type="button" onClick={cancel}>
          Cancel
        </button>
      </form>
    </fieldset>
  )
}

function ProductFields({ record, selectVariant }) {
  const d = record.productDetails || {}
  const [category, setCategory] = useState(d.categoryId || '')
  const preview = useData(!d.id && api.zenxposGetProductCodePreview, {})
  const cats = useData(api.zenxposGetCategories, active)
  const sub = useData(category && api.zenxposGetSubCategories, {
    ...active,
    categoryId: category,
  })
  const brands = useData(api.zenxposGetBrands, active)
  const units = useData(api.zenxposGetUnitTypes, active)
  const taxes = useData(api.zenxposGetTaxes, active)
  const queries = [cats, brands, units, taxes, sub]
  const wait = queries.find((q) => q.error || q.loading)
  if (queries.slice(0, 4).some((q) => !q.data) || preview.loading)
    return <Status query={wait || preview} />
  return (
    <>
      <label>
        Product code
        <input
          name="productCode"
          required
          defaultValue={d.productCode || preview.data?.productCode}
        />
      </label>
      <label>
        Product name
        <input
          name="productFullName"
          minLength={3}
          required
          defaultValue={d.productFullName}
        />
      </label>
      <label>
        Short name
        <input
          name="productShortName"
          required
          defaultValue={d.productShortName}
        />
      </label>
      <label>
        Category
        <select
          required
          name="categoryId"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Select</option>
          {cats.data.categories?.map((v) => (
            <option key={v.id} value={v.id}>
              {v.categoryName}
            </option>
          ))}
        </select>
      </label>
      {wait && <Status query={wait} />}
      {[
        [
          sub.data?.subCategories,
          'subCategoryId',
          'Subcategory',
          'subCategoryName',
        ],
        [brands.data.brands, 'brandId', 'Brand', 'brandName'],
        [units.data.unitTypes, 'unitTypeId', 'Unit', 'unitTypeName'],
        [taxes.data.taxes, 'taxId', 'Tax %', 'taxPercent'],
      ].map(([rows, k, label, name]) => (
        <label key={k}>
          {label}
          <select
            key={rows?.length}
            name={k}
            required={['unitTypeId', 'taxId'].includes(k)}
            defaultValue={d[k] ?? ''}
          >
            <option value="">Select</option>
            {rows?.map((v) => (
              <option value={v.id} key={v.id}>
                {v[name]}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label>
        HSN
        <input
          name="hsnCode"
          required
          pattern="[0-9]{2,8}"
          defaultValue={d.hsnCode}
        />
      </label>
      <label>
        Image
        <input type="file" accept="image/*" name="productImage" />
      </label>
      {d.id ? (
        <>
          <Table
            rows={record.variants}
            columns={{
              variantCode: 'Variant',
              eanCode: 'EAN',
              mrp: 'MRP',
              salePrice: 'Price',
            }}
            actions={(v) => (
              <button type="button" onClick={() => selectVariant(v)}>
                Edit variant
              </button>
            )}
          />
          <button type="button" onClick={() => selectVariant({})}>
            Add variant
          </button>
        </>
      ) : (
        <VariantFields code={preview.data?.variantCode} />
      )}
      <div className="tools">
        {Object.entries(controls).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="checkbox"
              name={k}
              defaultChecked={Number(record.productControl?.[k]) === 1}
            />
          </label>
        ))}
      </div>
      <button className="primary" disabled={!!wait}>
        Save product
      </button>
    </>
  )
}
async function saveProduct(f, record) {
  const fd = new FormData()
  const id = record.productDetails?.id
  const { productCode, productFullName, productShortName, hsnCode } = f
  if (!productFullName) throw Error('Enter product details')
  const details = {
    productId: id,
    productCode,
    productFullName,
    productShortName,
    hsnCode,
    status: Number(f.status),
  }
  for (const k of [
    'categoryId',
    'subCategoryId',
    'brandId',
    'unitTypeId',
    'taxId',
  ])
    details[k] = Number(f[k]) || null
  fd.append('productDetails', JSON.stringify(details))
  if (f.productImage?.size) fd.append('productImage', f.productImage)
  const flags = Object.fromEntries(
    Object.keys(controls).map((k) => [k, Number(!!f[k])])
  )
  if (!id) {
    fd.append('productControl', JSON.stringify(flags))
    fd.append(
      'variants',
      JSON.stringify([{ ...variantPayload(f, f.unit), variantId: 0 }])
    )
    await result(postMethod(api.zenxposAddProduct, fd))
  } else {
    await result(postMethod(api.zenxposUpdateProduct, fd))
    await result(
      postMethod(api.zenxposUpdateProductControls, { ...flags, productId: id })
    )
  }
}
function CustomerFields({ d }) {
  const credit = useSelector((s) =>
    [3, 4].includes(Number(s.auth.user.businessTypeId))
  )
  return (
    <>
      <label>
        Name
        <input
          name="customerName"
          defaultValue={d.customerName}
          pattern="(?=.*[A-Za-z])[A-Za-z0-9]+"
          title="Letters and numbers only, including at least one letter"
          required
        />
      </label>
      <label>
        Mobile
        <input
          name="mobile"
          defaultValue={d.mobile}
          pattern="[6-9][0-9]{9}"
          maxLength={10}
          required
        />
      </label>
      <label>
        Type
        <select name="customerType" defaultValue={d.customerType || 1}>
          <option value="1">Regular</option>
          <option value="2">Wholesale</option>
        </select>
      </label>
      {Object.entries({
        city: 'City',
        address: 'Address',
        gst: 'GST number',
        birthday: 'Birthday (DD-MM-YYYY)',
        anniversary: 'Anniversary (DD-MM-YYYY)',
        preferredTable: 'Preferred table',
      }).map(([k, label]) => (
        <label key={k}>
          {label}
          <input name={k} defaultValue={d[k]} required={k === 'city'} />
        </label>
      ))}
      {Object.entries({
        discount: 'Discount %',
        creditLimit: 'Credit limit',
        creditDays: 'Credit days',
        outstandingAmount: 'Outstanding amount',
      }).map(([k, label]) => (
        <label key={k}>
          {label}
          <input
            name={k}
            type="number"
            min="0"
            max={k === 'discount' ? 100 : undefined}
            step={k === 'creditDays' ? 1 : 0.01}
            required={k === 'discount' || (credit && k === 'creditLimit')}
            defaultValue={d[k] ?? 0}
          />
        </label>
      ))}
    </>
  )
}
export function Catalog({ name }) {
  const cfg = config[name],
    product = name === 'ProductScreen',
    customer = name === 'CustomerScreen'
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState({ searchStr: '', status: '' })
  const [variant, selectVariant] = useState(null)
  const [record, edit] = useState(null)
  const { run, busy } = useAction()
  const query = useData(cfg.list, {
    ...(product
      ? {
          categoryId: '',
          subCategoryId: '',
          brandId: '',
          colourId: '',
          sizeId: '',
          taxId: '',
        }
      : customer
      ? { customerType: '' }
      : {}),
    ...filter,
    page,
  })
  function submit(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    run(async () => {
      if (product) {
        f.unit = e.currentTarget.elements.unitTypeId?.selectedOptions[0]?.text
        await saveProduct(f, record)
      } else {
        if (record.id) f.id = record.id
        f.status = Number(f.status)
        if (customer)
          for (const k of [
            'customerType',
            'discount',
            'creditLimit',
            'creditDays',
            'outstandingAmount',
          ])
            f[k] = Number(f[k])
        const url = customer
          ? record.id
            ? api.zenxposUpdateCustomer
            : api.zenxposAddCustomer
          : record.id
          ? api.zenxposUpdateExpenseHead
          : api.zenxposAddExpenseHead
        await result(postMethod(url, f))
      }
      toast.success('Saved')
      edit(null)
      query.refresh()
    })
  }
  if (variant)
    return (
      <VariantEditor
        variant={variant}
        record={record}
        done={() => {
          selectVariant(null)
          edit(null)
          query.refresh()
        }}
        cancel={() => selectVariant(null)}
      />
    )
  if (record)
    return (
      <>
        <h3>
          {record.id || record.productDetails ? 'Edit' : 'Add'} {cfg.title}
        </h3>
        <fieldset disabled={busy}>
          <form onSubmit={submit}>
            <label>
              Status
              <select
                name="status"
                defaultValue={
                  record.productDetails?.status ?? record.status ?? 1
                }
              >
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </label>
            {product ? (
              <ProductFields record={record} selectVariant={selectVariant} />
            ) : customer ? (
              <CustomerFields d={record} />
            ) : (
              <label>
                Expense head
                <input
                  required
                  name="expenseHead"
                  defaultValue={record.expenseHead}
                />
              </label>
            )}
            {!product && <button className="primary">Save</button>}
            <button type="button" onClick={() => edit(null)}>
              Cancel
            </button>
          </form>
        </fieldset>
      </>
    )
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setPage(1)
          setFilter(Object.fromEntries(new FormData(e.currentTarget)))
          query.refresh()
        }}
      >
        <label>
          Search
          <input name="searchStr" defaultValue={filter.searchStr} />
        </label>
        <label>
          Status
          <select name="status" defaultValue={filter.status}>
            <option value="">All</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
        </label>
        {customer && (
          <label>
            Type
            <select name="customerType" defaultValue={filter.customerType}>
              <option value="">All</option>
              <option value="1">Regular</option>
              <option value="2">Wholesale</option>
            </select>
          </label>
        )}
        <button>Search</button>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => edit({})}
        >
          Add {cfg.title}
        </button>
      </form>
      <Status query={query} />
      {query.data && (
        <Table
          columns={{ ...cfg.columns, state: 'Status' }}
          rows={query.data[cfg.key]?.map((r) => ({
            ...r,
            state: Number(r.status) ? 'Active' : 'Inactive',
            type: Number(r.customerType) === 1 ? 'Regular' : 'Wholesale',
          }))}
          actions={(r) => (
            <button
              disabled={busy}
              onClick={() =>
                run(async () =>
                  edit(
                    await result(
                      postMethod(
                        cfg.detail,
                        product ? { productId: r.productId } : { id: r.id }
                      )
                    )
                  )
                )
              }
            >
              View / Edit
            </button>
          )}
        />
      )}
      <Pager page={page} setPage={setPage} info={query.data?.pagination} />
    </>
  )
}
