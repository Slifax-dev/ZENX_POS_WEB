import { useState } from 'react'
import { Plus, Search, Pencil, Download } from 'lucide-react'
import AddNewSubCategoryModal from '../components/AddNewSubCategoryModal'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { active, result, useData, useAction } from '../dashboard/operations'
import { Status } from '../dashboard/Tables'

function pageNumbers(page, last) {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1)
  if (page <= 3) return [1, 2, 3, 4, '...', last]
  if (page >= last - 2) return [1, '...', last - 3, last - 2, last - 1, last]
  return [1, '...', page - 1, page, page + 1, '...', last]
}

const labels = [
  'S.No',
  'Subcategory Code',
  'Subcategory Name',
  'Category Name',
  'Status',
]
const statusLabel = (row) => (Number(row.status) === 1 ? 'Active' : 'In-Active')

function Export({ rows, offset }) {
  const [open, setOpen] = useState(false)
  const values = rows.map((row, i) => [
    String(offset + i + 1),
    String(row.subCategoryCode ?? ''),
    String(row.subCategoryName ?? ''),
    String(row.categoryName ?? ''),
    statusLabel(row),
  ])
  function csv() {
    setOpen(false)
    const quote = (s) =>
      '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
    const text = [labels, ...values]
      .map((row) => row.map(quote).join(','))
      .join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' })
    )
    link.download = 'subcategories.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <div
        className="relative print:hidden"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false)
        }}
      >
        <button
          className="flex h-10 items-center gap-2 px-4"
          disabled={!rows.length}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Download size={16} />
          Export
        </button>
        {open && (
          <div className="absolute right-0 z-10 mt-1 grid min-w-36 gap-1 rounded-xl bg-[var(--dropdown-bg)] p-2 shadow-lg">
            <button onClick={csv}>CSV</button>
            <button
              onClick={() => {
                setOpen(false)
                window.print()
              }}
            >
              PDF
            </button>
          </div>
        )}
      </div>
      <table className="hidden print:table">
        <thead>
          <tr>
            {labels.map((l) => (
              <th key={l}>{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {values.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={labels[j]}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

const initial = { categoryId: null, searchStr: '', status: '', page: 1 }

export default function SubCategoryScreen() {
  const [filters, setFilters] = useState(initial)
  const [modal, setModal] = useState(null)
  const { busy, run } = useAction()
  const parents = useData(api.zenxposGetCategories, active)
  const categories = parents.data?.categories || []
  const query = useData(api.zenxposGetSubCategories, filters)
  const rows = query.data?.subCategories || []
  const info = query.data?.pagination
  const size = Number(info?.perPage || 10)
  const last = Number(
    info?.lastPage || Math.ceil(info?.totalRecords / size) || 1
  )
  const page = filters.page

  function go(page) {
    setFilters({ ...filters, page })
  }

  function search(e) {
    e.preventDefault()
    const { searchStr, status, parent } = Object.fromEntries(
      new FormData(e.currentTarget)
    )
    const category = categories.find((c) => c.categoryName === parent)
    if (parent && !category) {
      const input = e.currentTarget.elements.parent
      input.setCustomValidity('Select a category from the list')
      input.reportValidity()
      return
    }
    setFilters({
      categoryId: category?.id ?? null,
      searchStr,
      status: status ?? '',
      page: 1,
    })
    query.refresh()
  }

  function edit(id) {
    run(async () => {
      const record = await result(
        postMethod(api.zenxposGetSubCategoryById, { id })
      )
      setModal({ record })
    })
  }

  return (
    <section className="pos-page retail-panel flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold leading-tight">Subcategory</h2>
          <p className="text-sm text-[var(--muted-color)]">
            Create or Manage Subcategories
          </p>
        </div>
        <button
          className="primary inline-flex w-auto shrink-0 justify-center whitespace-nowrap h-10 items-center gap-2 px-4"
          disabled={busy || !parents.data}
          onClick={() => setModal({})}
        >
          <Plus size={18} />
          Add New Subcategory
        </button>
      </div>

      {/* Filters + Export bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <form
          onSubmit={search}
          className="flex min-w-0 max-w-full flex-wrap items-center gap-3"
        >
          <input
            type="search"
            name="searchStr"
            className="h-10 w-64 min-w-0"
            aria-label="Search by Subcategory Name"
            placeholder="Search by Subcategory Name"
          />
          <input
            type="search"
            className="h-10 w-44 min-w-0"
            aria-label="Category"
            placeholder="Category"
            list="parent-categories"
            name="parent"
            autoComplete="off"
            onInput={(e) => e.currentTarget.setCustomValidity('')}
          />
          <datalist id="parent-categories">
            {categories.map((c) => (
              <option key={c.id} value={c.categoryName}>
                {c.categoryCode}
              </option>
            ))}
          </datalist>
          <select
            name="status"
            aria-label="Status"
            defaultValue="any"
            className="h-10 w-36"
          >
            <option disabled value="any">
              Status
            </option>
            <option value="1">Active</option>
            <option value="0">In-Active</option>
            <option value="">Both</option>
          </select>
          <button
            className="primary inline-flex w-auto shrink-0 justify-center whitespace-nowrap h-10 items-center gap-2 px-4"
            aria-label="Search"
          >
            <Search size={18} />
            Search
          </button>
        </form>
        <Export rows={rows} offset={(page - 1) * size} />
      </div>

      {/* Status */}
      <Status query={parents} />
      <Status query={query} />

      {/* Table */}
      <div className="overflow-x-auto rounded-xl print:hidden">
        <table className="w-full [&_th]:py-2! [&_td:not([colspan])]:py-1!">
          <thead>
            <tr>
              {[...labels, 'Actions'].map((label, i) => (
                <th
                  key={label}
                  style={{ width: [10, 18, 22, 22, 16, 12][i] + '%' }}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.id}>
                <td>{(page - 1) * size + i + 1}</td>
                <td>{row.subCategoryCode}</td>
                <td>{row.subCategoryName}</td>
                <td>{row.categoryName}</td>
                <td>
                  <span
                    className="rounded-full px-3 py-1 text-xs font-semibold text-white"
                    style={{
                      background:
                        Number(row.status) === 1 ? 'var(--blue)' : 'var(--red)',
                    }}
                  >
                    {statusLabel(row)}
                  </span>
                </td>
                <td>
                  <button
                    className="grid size-8 min-h-8! place-items-center p-0!"
                    aria-label={'Edit ' + row.subCategoryName}
                    disabled={busy || !parents.data}
                    onClick={() => edit(row.id)}
                  >
                    <Pencil size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {query.data && !rows.length && (
              <tr>
                <td colSpan={6} className="py-6 text-center">
                  No Subcategories Found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {last > 1 && (
        <nav className="tools justify-center" aria-label="Subcategory pages">
          <button disabled={page === 1} onClick={() => go(1)}>
            First
          </button>
          <button disabled={page === 1} onClick={() => go(page - 1)}>
            Back
          </button>
          {pageNumbers(page, last).map((n, i) =>
            n === '...' ? (
              <span key={'gap' + i}>...</span>
            ) : (
              <button
                key={n}
                className={n === page ? 'primary w-auto' : ''}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => go(n)}
              >
                {n}
              </button>
            )
          )}
          <button disabled={page === last} onClick={() => go(page + 1)}>
            Next
          </button>
          <button disabled={page === last} onClick={() => go(last)}>
            Last
          </button>
        </nav>
      )}

      {/* Modal */}
      {modal && (
        <AddNewSubCategoryModal
          categories={categories}
          editData={modal.record}
          onClose={() => setModal(null)}
          onSuccess={() => {
            setModal(null)
            go(1)
            query.refresh()
          }}
        />
      )}
    </section>
  )
}
