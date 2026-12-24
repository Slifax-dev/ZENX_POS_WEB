/* eslint react-refresh/only-export-components: off */
import { exportToCSV, exportToPDF } from '../modules/exports'
import { toast } from 'sonner'
import { useRef, useCallback, useEffect, useState } from 'react'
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
  // Fetch the list when the endpoint or its filters change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(1)
  }, [load])
  return { rows, pagination, page, loading, load }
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
  extraFilters,
  hideSearch,
  actions,
  onReset,
  addLabel,
  searchPlaceholder,
}) {
  const [exportOpen, setExportOpen] = useState(false)
  const last = Number(pagination?.lastPage || 1)
  return (
    <section className="space-y-4">
      <header className="relative z-30 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="text-sm text-[color:var(--muted-color)]">
            {description}
          </p>
        </div>
        {actions}
        {onExport && (
          <div
            className="relative"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                setExportOpen(false)
            }}
            onKeyDown={(e) => e.key === 'Escape' && setExportOpen(false)}
          >
            <button
              className="retail-button"
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((open) => !open)}
            >
              Export
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-full z-50 mt-1 grid min-w-28 gap-1 rounded-xl border border-[var(--border-color)] bg-[var(--dropdown-bg)] p-2 shadow-lg">
                <button
                  className="retail-button"
                  onClick={() => {
                    setExportOpen(false)
                    onExport('csv')
                  }}
                >
                  CSV
                </button>
                <button
                  className="retail-button"
                  onClick={() => {
                    setExportOpen(false)
                    onExport('pdf')
                  }}
                >
                  PDF
                </button>
              </div>
            )}
          </div>
        )}
        <button className="retail-primary" onClick={onAdd}>
          {addLabel ? '+ ' + addLabel : 'New ' + title.replace(/s$/, '')}
        </button>
      </header>
      <div className="retail-panel flex flex-wrap gap-3">
        {!hideSearch && (
          <input
            className="retail-input min-w-56 flex-1"
            placeholder={searchPlaceholder || 'Search ' + title.toLowerCase()}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(1)}
          />
        )}
        {extraFilters}
        <select
          className="retail-input w-40"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Both statuses</option>
          <option value="1">Active</option>
          <option value="0">Inactive</option>
        </select>
        <button className="retail-button" onClick={() => load(1)}>
          Search
        </button>
        <button
          className="retail-button"
          onClick={() => {
            setSearch('')
            setStatus('')
            onReset?.()
          }}
        >
          Reset
        </button>
      </div>
      <div className="retail-panel overflow-x-auto">
        {loading ? <p className="p-8 text-center">Loading…</p> : children}
        {last > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              className="retail-button"
              disabled={page <= 1}
              onClick={() => load(1)}
            >
              First
            </button>
            <button
              className="retail-button"
              disabled={page <= 1}
              onClick={() => load(page - 1)}
            >
              Back
            </button>
            {Array.from({ length: last }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                className={n === page ? 'retail-primary' : 'retail-button'}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => load(n)}
              >
                {n}
              </button>
            ))}
            <span className="px-2 text-sm">
              Page {page} of {last}
            </span>
            <button
              className="retail-button"
              disabled={page >= last}
              onClick={() => load(page + 1)}
            >
              Next
            </button>
            <button
              className="retail-button"
              disabled={page >= last}
              onClick={() => load(last)}
            >
              Last
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export function PromotionTable({ columns, rows, onEdit }) {
  return (
    <table className="w-full min-w-[680px] text-left text-sm">
      <thead>
        <tr className="border-b border-[var(--border-color)]">
          {columns.map((c) => (
            <th key={c.label} className="px-3 py-3 font-semibold">
              {c.label}
            </th>
          ))}
          <th className="px-3 py-3">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr
            className="border-b border-[var(--border-color)]/60"
            key={row.id || i}
          >
            {columns.map((c) => (
              <td className="px-3 py-3" key={c.label}>
                {c.render ? c.render(row, i) : row[c.key] ?? '—'}
              </td>
            ))}
            <td className="px-3 py-3">
              <button className="retail-link" onClick={() => onEdit(row)}>
                Edit
              </button>
            </td>
          </tr>
        ))}
        {!rows.length && (
          <tr>
            <td
              className="p-8 text-center text-[color:var(--muted-color)]"
              colSpan={columns.length + 1}
            >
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
      className={'rounded-2xl bg-[var(--panel-bg)] text-[var(--text-color)] px-5 pb-5 shadow-2xl ' +
        (wide ? 'w-5xl' : 'w-3xl')}
    >
      <div className="sticky top-0 z-10 mb-4 flex items-center justify-between gap-3 bg-[var(--panel-bg)] py-4">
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
export function useProducts() {
  const [products, setProducts] = useState([])
  const latest = useRef(0)
  const searchProducts = async (query) => {
    const id = ++latest.current
    setProducts([])
    if (!query.trim()) return
    try {
      const res = await postMethod(api.zenxposSearchProducts, {
        searchStr: query,
      })
      if (id === latest.current && res?.success) setProducts(res.data || [])
    } catch (e) {
      if (id === latest.current) toast.error(e.message)
    }
  }
  return { products, searchProducts }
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
export function exportRows(filename, rows, format = 'csv', title) {
  if (!rows.length) return
  const keys = [...new Set(rows.flatMap(Object.keys))]
  const values = rows.map((row) =>
    keys.map((k) =>
        row[k] && typeof row[k] === 'object'
          ? JSON.stringify(row[k])
          : row[k] ?? ''
    )
  )
  const name = filename.replace(/\.csv$/i, '')
  if (format === 'pdf') exportToPDF(values, keys, name, title || name)
  else exportToCSV(values, keys, name)
}
export { api, postMethod, getMethod }
