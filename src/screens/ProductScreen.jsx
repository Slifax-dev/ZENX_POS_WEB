import { useState } from 'react'
import {
  Package,
  Eye,
  Pencil,
  Plus,
  Search,
  RotateCcw,
  Upload,
} from 'lucide-react'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import {
  active,
  useData,
  useAction,
  result,
  money,
} from '../dashboard/operations'
import { Status } from '../dashboard/Tables'
import MasterExportButton from '../components/MasterExportButton'
import ViewProductVariantsModal from '../components/ViewProductVariantsModal'
import NewProductScreen from './NewProductScreen'
import BulkUploadScreen from './BulkUploadScreen'
import { filters } from './productModel'
import {
  usePurchaseData,
  conversionText,
} from '../purchase/productSourcingData'
import './Products.css'

const groups = {
  categoryId: [
    'Category',
    api.zenxposGetCategories,
    'categories',
    'categoryName',
  ],
  subCategoryId: [
    'Subcategory',
    api.zenxposGetSubCategories,
    'subCategories',
    'subCategoryName',
  ],
  brandId: ['Brand', api.zenxposGetBrands, 'brands', 'brandName'],
  colourId: ['Colour', api.zenxposGetColours, 'colours', 'colourName'],
  sizeId: ['Size', api.zenxposGetSizes, 'sizes', 'sizeName'],
}
export default function ProductScreen({ purchaseLocked = true }) {
  const [group, setGroup] = useState('')
  const [filter, setFilter] = useState(filters)
  const [screen, show] = useState(null)
  const { busy, run } = useAction()
  const [label, url, key, field] = groups[group] || []
  const options = useData(
    url,
    group === 'subCategoryId' ? { ...active, categoryId: '' } : active
  )
  const rows = useData(api.zenxposGetProducts, filter)
  const products = rows.data?.products || []
  const ids = [...new Set(products.map((p) => p.productId))].join(',')
  const sources = usePurchaseData(
    !purchaseLocked && ids ? 'product-sourcing' : null,
    { productIds: ids },
    rows.key
  )
  const info = rows.data?.pagination
  const page = filter.page
  const last = Number(
    info?.lastPage || Math.ceil(info?.totalRecords / (info?.perPage || 10)) || 1
  )
  function go(page) {
    setFilter({ ...filter, page })
  }
  function search(e) {
    e.preventDefault()
    const { searchStr, status, choice } = Object.fromEntries(
      new FormData(e.currentTarget)
    )
    const selected = options.data?.[key]?.find((r) => r[field] === choice)
    if (choice && !selected) {
      const input = e.currentTarget.elements.choice
      input.setCustomValidity('Select a value from the list')
      input.reportValidity()
      return
    }
    setFilter({
      ...filters,
      searchStr,
      status: status || '',
      ...(group ? { [group]: selected?.id ?? '' } : {}),
    })
    rows.refresh()
  }
  function details(id, mode) {
    run(async () => {
      const data = await result(
        postMethod(api.zenxposGetProductByID, { productId: id })
      )
      if (!data?.productDetails) throw Error('Product details unavailable')
      show({
        mode,
        data: {
          ...data,
          productDetails: {
            ...data.productDetails,
            id: data.productDetails.id ?? id,
          },
        },
      })
    })
  }
  function close() {
    show(null)
    rows.refresh()
  }
  const headers = [
    'S.No',
    'Code / EAN',
    'Product',
    'GST / HSN',
    'QOH',
    'Price',
    ...(!purchaseLocked ? ['Min / Max', 'Conversion', 'Suppliers'] : []),
    'Status',
  ]
  const values = products.map((p, i) => {
    const source = sources.data?.find(
      (s) => String(s.productId) === String(p.productId)
    )
    const variant =
      source?.variants?.find((v) => v.variantCode === p.variantCode) ||
      source?.variants?.[0]
    return [
      (page - 1) * Number(info?.perPage || 10) + i + 1,
      [p.productCode, p.variantCode || '—', 'EAN ' + (p.eanCode || '—')].join(
        '\n'
      ),
      [p.productFullName, p.categoryName || '—'].join('\n'),
      [p.taxName || '—', 'HSN ' + (p.hsnCode || '—')].join('\n'),
      Number(p.qoh ?? 0),
      money(p.salePrice) + '\nMRP ' + money(p.mrp),
      ...(!purchaseLocked
        ? [
            variant && (variant.minStock || variant.maxStock)
              ? variant.minStock + ' / ' + variant.maxStock
              : '—',
            conversionText(variant),
            source?.suppliers?.map((s) => s.name).join(', ') || '—',
          ]
        : []),
      Number(p.status) === 1 ? 'Active' : 'In-Active',
    ]
  })
  return (
    <>
      <section
        hidden={!!screen && screen.mode !== 'view'}
        className="pos-page retail-panel products"
      >
        <div className="products__page-header flex flex-wrap items-center justify-between gap-3">
          <div className="product-title">
            <span>
              <Package />
            </span>
            <div>
              <h2>Products</h2>
              <p className="text-sm text-[var(--muted-color)]">
                Create or Manage Products
              </p>
            </div>
          </div>
          <div className="tools">
            <button disabled={busy} onClick={() => show({ mode: 'bulk' })}>
              <Upload />
              Bulk Upload
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => show({ mode: 'add' })}
            >
              <Plus />
              Add New Product
            </button>
          </div>
        </div>
        <div className="products__toolbar flex flex-wrap items-center justify-between gap-3">
          <form
            onSubmit={search}
            onReset={() => {
              setGroup('')
              setFilter(filters)
              rows.refresh()
            }}
          >
            <input
              type="search"
              name="searchStr"
              placeholder="Search by Product Name"
              aria-label="Search by Product Name"
            />
            <select
              aria-label="Filter"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              <option value="">Filter</option>
              {Object.entries(groups).map(([id, [name]]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <input
              key={group}
              type="search"
              disabled={!group || options.loading}
              placeholder={label || 'Select group'}
              aria-label="Filter value"
              list="product-options"
              name="choice"
              onInput={(e) => e.target.setCustomValidity('')}
            />
            <datalist id="product-options">
              {options.data?.[key]?.map((r) => (
                <option key={r.id} value={r[field]} />
              ))}
            </datalist>
            <select name="status" aria-label="Status" defaultValue="any">
              <option disabled value="any">
                Status
              </option>
              <option value="1">Active</option>
              <option value="0">In-Active</option>
              <option value="">Both</option>
            </select>
            <button className="primary">
              <Search />
              Search
            </button>
            <button type="reset">
              <RotateCcw />
              Reset
            </button>
          </form>
          <MasterExportButton
            labels={headers}
            values={values}
            title="Products"
          />
        </div>
        <Status query={options} />
        <Status query={rows} />
        <Status query={sources} />
        <div className="products__table-wrap print:hidden">
          <table>
            <thead>
              <tr>
                {[...headers, 'Actions'].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {products.map((p, i) => (
                <tr key={i}>
                  {values[i].slice(0, -1).map((value, j) => (
                    <td key={headers[j]}>
                      {String(value)
                        .split('\n')
                        .map((part, k) =>
                          k ? (
                            <small
                              className="block text-[var(--muted-color)]"
                              key={k}
                            >
                              {part}
                            </small>
                          ) : (
                            <span
                              key={k}
                              className={
                                j === 4 && Number(value) <= 0
                                  ? 'text-[var(--red)]'
                                  : ''
                              }
                            >
                              {part}
                            </span>
                          )
                        )}
                    </td>
                  ))}
                  <td>
                    <span
                      className="rounded-full px-2 py-1 text-xs text-white"
                      style={{
                        background: Number(p.status)
                          ? 'var(--blue)'
                          : 'var(--red)',
                      }}
                    >
                      {values[i].at(-1)}
                    </span>
                  </td>
                  <td>
                    <button
                      aria-label={'Edit ' + p.productFullName}
                      disabled={busy}
                      onClick={() => details(p.productId, 'edit')}
                    >
                      <Pencil />
                    </button>{' '}
                    <button
                      aria-label={'View ' + p.productFullName}
                      disabled={busy}
                      onClick={() => details(p.productId, 'view')}
                    >
                      <Eye />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.data && !products.length && (
            <p className="p-5 text-center">No products found</p>
          )}
        </div>
        {last > 1 && (
          <nav className="tools master-list__pagination justify-center" aria-label="Product pages">
            <button disabled={page === 1} onClick={() => go(1)}>
              First
            </button>
            <button disabled={page === 1} onClick={() => go(page - 1)}>
              Back
            </button>
            {Array.from(
              { length: Math.min(5, last) },
              (_, i) => Math.max(1, Math.min(page - 2, last - 4)) + i
            ).map((n) => (
              <button
                key={n}
                className={n === page ? 'primary' : ''}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => go(n)}
              >
                {n}
              </button>
            ))}
            <button disabled={page === last} onClick={() => go(page + 1)}>
              Next
            </button>
            <button disabled={page === last} onClick={() => go(last)}>
              Last
            </button>
          </nav>
        )}
      </section>
      {screen?.mode === 'view' && (
        <ViewProductVariantsModal
          data={screen.data}
          onClose={() => show(null)}
        />
      )}
      {screen?.mode === 'bulk' && (
        <BulkUploadScreen onClose={close} onAdd={() => show({ mode: 'add' })} />
      )}
      {['add', 'edit'].includes(screen?.mode) && (
        <NewProductScreen
          editData={screen.data}
          purchaseLocked={purchaseLocked}
          onClose={close}
        />
      )}
    </>
  )
}
