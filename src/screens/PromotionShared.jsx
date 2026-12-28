/* eslint react-refresh/only-export-components: off */
import { exportToCSV, exportToPDF } from '../modules/exports'
import { toast } from 'sonner'
import { Fragment, useRef, useCallback, useEffect, useState } from 'react'
import { postMethod, getMethod } from '../api/axiosInstance'
import api from '../api/apiServices'
import './Promotions.css'

export const GROUP_TYPES = [
  ['1', 'Category', api.zenxposGetCategories, 'categories', 'categoryName'],
  [
    '2',
    'Sub-Category',
    api.zenxposGetSubCategories,
    'subCategories',
    'subCategoryName',
  ],
  ['3', 'Brand', api.zenxposGetBrands, 'brands', 'brandName'],
  ['4', 'Colour', api.zenxposGetColours, 'colours', 'colourName'],
  ['5', 'Size', api.zenxposGetSizes, 'sizes', 'sizeName'],
]

export function usePromotionList(
  endpoint,
  listKey,
  search,
  status,
  extra = {}
) {
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({})
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const latest = useRef(0)
  const filters = useRef({ search, status, extra })
  filters.current = { search, status, extra }
  const load = useCallback(
    async (nextPage = 1) => {
      const request = ++latest.current
      setLoading(true)
      setPage(nextPage)
      try {
        const { search: currentSearch, status: currentStatus, extra: currentExtra } = filters.current
        const res = await postMethod(endpoint, {
          page: nextPage,
          ...('groupType' in currentExtra ? {} : { searchStr: currentSearch }),
          status: currentStatus,
          ...currentExtra,
        })
        if (request !== latest.current) return
        if (!res?.success)
          throw Error(res?.message || 'Could not load promotions')
        setRows(res.data?.[listKey] || [])
        setPagination(res.data?.pagination || {})
      } catch (e) {
        if (request === latest.current) {
          setRows([])
          setPagination({})
          toast.error(e.message)
        }
      } finally {
        if (request === latest.current) setLoading(false)
      }
    },
    [endpoint, listKey]
  )
  // Fetch the list when the endpoint or its filters change (typing is debounced).
  const filterKey = JSON.stringify([search, status, extra])
  const started = useRef(false)
  useEffect(() => {
    const timer = setTimeout(
      () => {
        started.current = true
        load(1)
      },
      started.current ? 350 : 0
    )
    return () => clearTimeout(timer)
  }, [load, filterKey])
  return { rows, pagination, page, loading, load }
}

export const formatDate = (value) => {
  const m = String(value || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (!m) return value || '—'
  const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m[2] - 1]
  return month ? m[1] + ' ' + month + ' ' + m[3] : value
}
export const isActive = (row) => Number(row.status) === 1

export function StatusBadge({ text }) {
  return (
    <span className={'promotion-badge promotion-badge--' + text.toLowerCase().replace(/[^a-z]/g, '')}>
      {text}
    </span>
  )
}
export const serialColumn = (list) => ({
  label: 'S.No',
  render: (_, i) => (list.page - 1) * Number(list.pagination.perPage || 10) + i + 1,
})
export const dateColumn = (label, key = 'toDate') => ({
  label,
  render: (row) => formatDate(row[key]),
})
export const statusColumn = (text = (row) => (isActive(row) ? 'Active' : 'In-Active')) => ({
  label: 'Status',
  text,
  render: (row) => <StatusBadge text={text(row)} />,
})

function Pagination({ pagination, page, load, count }) {
  const last = Number(pagination?.lastPage || 1)
  const total = Number(pagination?.total || 0)
  const perPage = Number(pagination?.perPage || 10)
  const first = (page - 1) * perPage + 1
  if (!count && last <= 1) return null
  const pages = [...new Set([1, page - 1, page, page + 1, last])].filter(
    (n) => n >= 1 && n <= last
  )
  return (
    <div className="promotion-pagination">
      <span className="promotion-pagination__info">
        {total ? `Showing ${first}–${first + count - 1} of ${total}` : `Page ${page} of ${last}`}
      </span>
      {last > 1 && (
        <nav className="promotion-pagination__pages" aria-label="Pages">
          <button className="retail-button" disabled={page <= 1} onClick={() => load(page - 1)}>
            Previous
          </button>
          {pages.map((n, i) => (
            <Fragment key={n}>
              {i > 0 && n - pages[i - 1] > 1 && <span>…</span>}
              <button
                className={n === page ? 'retail-primary' : 'retail-button'}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => load(n)}
              >
                {n}
              </button>
            </Fragment>
          ))}
          <button className="retail-button" disabled={page >= last} onClick={() => load(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  )
}

export function PromotionPage({
  title,
  description,
  search,
  setSearch,
  status,
  setStatus,
  onAdd,
  onExport,
  children,
  loading,
  pagination,
  page,
  load,
  rows = [],
  tabs,
  extraFilters,
  hideSearch,
  actions,
  onReset,
  addLabel,
  searchPlaceholder,
}) {
  return (
    <section className="promotion-page">
      <header className="promotion-page__header">
        <div className="promotion-page__title">
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {actions}
        <button className="retail-primary" onClick={onAdd}>
          {'+ ' + (addLabel || 'New ' + title.replace(/s$/, ''))}
        </button>
      </header>
      {tabs}
      <div className="retail-panel promotion-filters">
        {!hideSearch && (
          <input
            className="retail-input promotion-filters__search"
            aria-label="Search"
            type="search"
            placeholder={searchPlaceholder || 'Search ' + title.toLowerCase()}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(1)}
          />
        )}
        {extraFilters}
        <select
          className="retail-input"
          aria-label="Status filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="1">Active</option>
          <option value="0">Inactive</option>
        </select>
        <button
          className="retail-button"
          onClick={() => {
            setSearch('')
            setStatus('')
            onReset?.()
          }}
        >
          Clear
        </button>
        {onExport && (
          <div className="promotion-filters__export">
            <button className="retail-button" disabled={loading || !rows.length} onClick={() => onExport('csv')}>
              Excel
            </button>
            <button className="retail-button" disabled={loading || !rows.length} onClick={() => onExport('pdf')}>
              PDF
            </button>
          </div>
        )}
      </div>
      <div className="retail-panel promotion-list">
        {loading ? (
          <p className="promotion-list__loading">Loading…</p>
        ) : (
          <div className="promotion-list__scroll">{children}</div>
        )}
        <Pagination pagination={pagination} page={page} load={load} count={rows.length} />
      </div>
    </section>
  )
}

export function PromotionTable({ columns, rows, onEdit }) {
  return (
    <table className="promotion-table">
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.label}>{c.label}</th>
          ))}
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={row.id || i}>
            {columns.map((c) => (
              <td key={c.label}>
                {c.render ? c.render(row, i) : c.text ? c.text(row, i) : row[c.key] ?? '—'}
              </td>
            ))}
            <td>
              <button className="retail-button promotion-table__edit" onClick={() => onEdit(row)}>
                Edit
              </button>
            </td>
          </tr>
        ))}
        {!rows.length && (
          <tr>
            <td className="promotion-table__empty" colSpan={columns.length + 1}>
              No records found
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

export function Modal({ title, close, children, wide = false }) {

  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return
        const box = e.currentTarget.getBoundingClientRect()
        if (e.clientX < box.left || e.clientX > box.right ||
            e.clientY < box.top || e.clientY > box.bottom) close()
      }}
      className={'rounded-2xl bg-[var(--dropdown-bg)] text-[var(--text-color)] px-5 pb-5 shadow-2xl ' +
        (wide ? 'w-5xl' : 'w-3xl')}
    >
      <div className="sticky top-0 z-10 mb-4 flex items-center justify-between gap-3 bg-[var(--dropdown-bg)] py-4">
        <h3 className="text-lg font-bold">{title}</h3>
        <button type="button" className="retail-button shrink-0" onClick={close}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function Field({
  label,
  value,
  onChange,
  type = 'text',
  error,
  ...props
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">{label}</span>
      <input
        className="retail-input w-full"
        type={type}
        step={type === 'number' ? 'any' : undefined}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
      {error && <span className="text-xs text-red-600">{error}</span>}
    </label>
  )
}
export function StatusField({ value, onChange }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">Status</span>
      <select
        className="retail-input w-full"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        <option value="1">Active</option>
        <option value="0">Inactive</option>
      </select>
    </label>
  )
}
export const clampPercent = (value) => (Number(value) > 100 ? '100' : value)

// Type to search; pick a result from the list under the field.
export function ProductSearch({ label, name, meta, onChoose, onClear }) {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState(null)
  const latest = useRef(0)
  useEffect(() => {
    const id = ++latest.current
    const text = query.trim()
    if (text.length < 2) return
    const timer = setTimeout(async () => {
      try {
        const res = await postMethod(api.zenxposSearchProducts, { searchStr: text })
        if (!res?.success) throw Error(res?.message || 'Could not search products')
        if (id === latest.current) setItems(res.data || [])
      } catch (e) {
        if (id === latest.current) {
          setItems([])
          toast.error(e.response?.data?.message || e.message)
        }
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [query])
  if (name)
    return (
      <div className="promotion-product">
        <span className="promotion-product__label">{label}</span>
        <div className="promotion-product__selected">
          <div>
            <strong>{name}</strong>
            {meta && <small>{meta}</small>}
          </div>
          <button type="button" className="retail-button" onClick={onClear}>
            Change
          </button>
        </div>
      </div>
    )
  return (
    <div className="promotion-product">
      <label className="promotion-product__label">
        {label}
        <input
          type="text"
          className="retail-input"
          placeholder="Type product name or code"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            latest.current++
            setItems(null)
            setQuery(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault()
            if (e.key === 'Escape') setQuery('')
          }}
        />
      </label>
      {query.trim().length >= 2 && (
        <div className="promotion-product__results">
          {!items && <p>Searching…</p>}
          {items && !items.length && <p>No products found</p>}
          {items?.map((p) => (
            <button
              type="button"
              key={p.productId + '-' + p.variantId}
              onClick={() => {
                setQuery('')
                setItems(null)
                onChoose(p)
              }}
            >
              <strong>{p.productFullName}</strong>
              <span>
                {[p.productCode, p.eanCode, p.packSize, p.salePrice != null && '₹' + p.salePrice]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function useGroupOptions() {
  const [options, setOptions] = useState([])
  const latest = useRef(0)
  const load = async (type) => {
    const id = ++latest.current
    setOptions([])
    const conf = GROUP_TYPES.find((x) => x[0] === String(type))
    if (!conf) return setOptions([])
    const body =
      conf[0] === '2'
        ? { searchStr: '', status: 1, page: '', categoryId: '' }
        : { searchStr: '', status: 1, page: '' }
    const res = await postMethod(conf[2], body)
    if (id !== latest.current) return
    setOptions(
      (res?.data?.[conf[3]] || []).map((x) => ({ id: x.id, name: x[conf[4]] }))
    )
  }
  return { options, load }
}
export function exportRows(filename, rows, columns, format = 'csv', title) {
  if (!rows.length) return
  const keys = columns.map((c) => c.label)
  const values = rows.map((row, i) =>
    columns.map((c) => (c.text ? c.text(row, i) : c.render ? c.render(row, i) : row[c.key]) ?? '')
  )
  if (format === 'pdf') exportToPDF(values, keys, filename, title || filename)
  else exportToCSV(values, keys, filename)
}
export { api, postMethod, getMethod }
