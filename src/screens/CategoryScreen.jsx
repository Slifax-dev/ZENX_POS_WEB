import { useState } from 'react'
import { Plus, Search, Pencil, Download } from 'lucide-react'
import AddNewCategoryModal from '../components/AddNewCategoryModal'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { result, useData, useAction } from '../dashboard/operations'
import { Status } from '../dashboard/Tables'

function pageNumbers(page, last) {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1)
  if (page <= 3) return [1, 2, 3, 4, '...', last]
  if (page >= last - 2) return [1, '...', last - 3, last - 2, last - 1, last]
  return [1, '...', page - 1, page, page + 1, '...', last]
}

const labels = ['S.No', 'Category Code', 'Category Name', 'Status']
const statusLabel = (row) => Number(row.status) === 1 ? 'Active' : 'Inactive'

function Export({ rows, offset }) {
  const [open, setOpen] = useState(false)
  const values = rows.map((row, i) => [
    String(offset + i + 1),
    String(row.categoryCode ?? ''),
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
    link.download = 'categories.csv'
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

const initial = { searchStr: '', status: '', page: 1 }

export default function CategoryScreen() {
  const [filters, setFilters] = useState(initial)
  const [modal, setModal] = useState(null)
  const { busy, run } = useAction()
  const query = useData(api.zenxposGetCategories, filters)
  const rows = query.data?.categories || []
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
    const { searchStr, status } = Object.fromEntries(
      new FormData(e.currentTarget)
    )
    setFilters({ searchStr, status: status ?? '', page: 1 })
    query.refresh()
  }

  function edit(id) {
    run(async () => {
      const record = await result(postMethod(api.zenxposGetCategoryById, { id }))
      setModal({ record })
    })
  }

  return (
    <section className="pos-page retail-panel master-list flex flex-col gap-6">
      {/* Header */}
      <div className="master-list__header">
        <div className="flex flex-col gap-1">
          <h2>Category</h2>
          <p className="text-sm text-[var(--muted-color)]">
            Create and manage your categories.
          </p>
        </div>
        <button
          className="primary master-list__add"
          disabled={busy}
          onClick={() => setModal({})}
        >
          <Plus size={18} />
          Add Category
        </button>
      </div>

      {/* Filters + Export bar */}
      <div className="master-list__toolbar">
        <form
          onSubmit={search}
          className="master-list__filters"
        >
          <label className="master-list__search-wrap">
            <Search size={17} aria-hidden="true" />
            <input type="search" name="searchStr" className="master-list__search" aria-label="Search by Category Name" placeholder="Search by Category Name" />
          </label>
          <select
            name="status"
            aria-label="Status"
            defaultValue=""
            className="master-list__input master-list__status-filter"
          >
            <option value="">
              All Status
            </option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button
            className="master-list__search-button"
            aria-label="Search"
          >
            <Search size={18} />
            Search
          </button>
        </form>
        <Export rows={rows} offset={(page - 1) * size} />
      </div>

      {/* Status */}
      <Status query={query} />

      {/* Table */}
      <div className="master-list__table-wrap print:hidden">
        <table className="master-list__table">
          <thead>
            <tr>
              {[...labels, 'Actions'].map((label, i) => (
                <th
                  key={label}
                  style={{ width: [15, 25, 25, 20, 15][i] + '%' }}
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
                <td>{row.categoryCode}</td>
                <td>{row.categoryName}</td>
                <td>
                  <span className={`master-list__badge ${Number(row.status) === 1 ? 'is-active' : 'is-inactive'}`}>
                    <span className="master-list__status-dot" aria-hidden="true" />
                    {statusLabel(row)}
                  </span>
                </td>
                <td>
                  <button
                    className="master-list__edit"
                    aria-label={'Edit ' + row.categoryName}
                    disabled={busy}
                    onClick={() => edit(row.id)}
                  >
                    <Pencil size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {query.data && !rows.length && (
              <tr>
                <td colSpan={5} className="master-list__empty">
                  <span className="master-list__empty-title">No Categories found</span>
                  <span className="master-list__empty-help">Try adjusting your search or status filter.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {last > 1 && (
        <nav className="master-list__pagination" aria-label="Category pages">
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
        <AddNewCategoryModal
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
