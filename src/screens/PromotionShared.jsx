/* eslint react-refresh/only-export-components: off */
import { exportToCSV } from '../modules/exports'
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
  const extraKey = JSON.stringify(extra)
  const load = useCallback(
    async (nextPage = 1) => {
      const request = ++latest.current
      setLoading(true)
      setPage(nextPage)
      try {
        const res = await postMethod(endpoint, {
          page: nextPage,
          ...('groupType' in JSON.parse(extraKey) ? {} : { searchStr: search }),
          status,
          ...JSON.parse(extraKey),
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
    [endpoint, extraKey, listKey, search, status]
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
}) {
  const last = Number(pagination?.lastPage || 1)
  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="text-sm text-[color:var(--muted-color)]">
            {description}
          </p>
        </div>
        {actions}
        {onExport && (
          <button className="retail-button" onClick={onExport}>
            Export CSV
          </button>
        )}
        <button className="retail-primary" onClick={onAdd}>
          ＋ New {title.replace(/s$/, '')}
        </button>
      </header>
      <div className="retail-panel flex flex-wrap gap-3">
        {!hideSearch && (
          <input
            className="retail-input min-w-56 flex-1"
            placeholder={`Search ${title.toLowerCase()}`}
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
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              className="retail-button"
              disabled={page <= 1}
              onClick={() => load(page - 1)}
            >
              Back
            </button>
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
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        className={`my-auto w-full ${
          wide ? 'max-w-5xl' : 'max-w-3xl'
        } rounded-2xl bg-[var(--panel-bg)] p-5 shadow-2xl`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <button className="retail-button" onClick={close}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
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
export function exportRows(filename, rows) {
  if (!rows.length) return
  const keys = [...new Set(rows.flatMap(Object.keys))]
  exportToCSV(
    rows.map((row) =>
      keys.map((k) =>
        row[k] && typeof row[k] === 'object'
          ? JSON.stringify(row[k])
          : row[k] ?? ''
      )
    ),
    keys,
    filename.replace(/\.csv$/i, '')
  )
}
export { api, postMethod, getMethod }
