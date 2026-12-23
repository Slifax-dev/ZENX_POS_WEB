import { useState } from 'react'
import { Plus, Pencil, Search } from 'lucide-react'
import { postMethod } from '../api/axiosInstance'
import { result, useData, useAction, active } from '../dashboard/operations'
import { Status } from '../dashboard/Tables'
import MasterExportButton from './MasterExportButton'

function pages(page, last) {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1)
  if (page <= 3) return [1, 2, 3, 4, '...', last]
  if (page >= last - 2) return [1, '...', last - 3, last - 2, last - 1, last]
  return [1, '...', page - 1, page, page + 1, '...', last]
}
export default function MasterList({
  title,
  plural,
  list,
  detail,
  collection,
  columns,
  Editor,
  filter,
  lookup,
  controls,
  onSaved,
  fullPage = false,
}) {
  const [filters, setFilters] = useState({
    page: 1,
    status: '',
    searchStr: '',
    ...(filter ? { [filter.key]: '' } : {}),
  })
  const [modal, setModal] = useState(null)
  const query = useData(list, filters)
  const options = useData(lookup?.url, active)
  const choices = lookup
    ? (options.data?.[lookup.key] || []).map((r) => [r.id, r[lookup.label]])
    : []
  const { busy, run } = useAction()
  const rows = query.data?.[collection] || []
  const { page } = filters
  const size = Number(query.data?.pagination?.perPage || 10)
  const last = Number(
    query.data?.pagination?.lastPage ||
      Math.ceil(query.data?.pagination?.totalRecords / size) ||
      1
  )
  const headers = ['S.No', ...columns.map((c) => c[1]), 'Status']
  const values = rows.map((r, i) => [
    (page - 1) * size + i + 1,
    ...columns.map(([key, , format]) =>
      format ? format(r[key]) : r[key] ?? ''
    ),
    Number(r.status) === 1 ? 'Active' : 'Inactive',
  ])
  const policy = controls?.(query.data) || {}
  const waiting = busy || !!(lookup && !options.data)
  function go(page) {
    setFilters({ ...filters, page })
  }
  function search(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    if (filter?.searchable && f[filter.key]) {
      const match = choices.find(([, label]) => label === f[filter.key])
      if (!match) {
        const input = e.currentTarget.elements.namedItem(filter.key)
        input.setCustomValidity('Select a ' + filter.label + ' from the list.')
        input.reportValidity()
        return
      }
      f[filter.key] = match[0]
    }
    setFilters({ status: '', ...f, page: 1 })
    query.refresh()
  }
  function edit(id) {
    run(async () => {
      const record = await result(postMethod(detail, { id }))
      if (!record) throw Error('Record not found')
      setModal({
        record: { ...record, id },
        row: rows.find((r) => r.id === id) ?? record,
      })
    })
  }
  const canOpen =
    modal && (modal.record ? !policy.noEdit?.(modal.row) : !policy.noAdd)
  const editor = canOpen && (
    <Editor
      editData={modal.record}
      choices={choices}
      onClose={() => setModal(null)}
      onSuccess={() => {
        setModal(null)
        go(1)
        query.refresh()
        onSaved?.()
      }}
    />
  )
  if (fullPage && editor)
    return <section className="pos-page retail-panel">{editor}</section>
  return (
    <section className="pos-page retail-panel master-list">
      <div className="master-list__header">
        <div>
          <h2>{plural}</h2>
          <p className="text-sm text-[var(--muted-color)]">
            Create and manage your {plural.toLowerCase()}.
          </p>
        </div>
        <div className="master-list__actions">
          {policy.actions}
          <button
            className="primary master-list__add"
            disabled={waiting || policy.noAdd}
            onClick={() => setModal({})}
          >
            <Plus size={18} />
            Add {title}
          </button>
        </div>
      </div>
      {policy.dialog}
      {policy.banner}
      <div className="master-list__toolbar">
        <form onSubmit={search} className="master-list__filters">
          <label className="master-list__search-wrap">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              className="master-list__search"
              name="searchStr"
              aria-label={'Search ' + plural}
              placeholder={'Search by ' + title + ' Name'}
            />
          </label>
          {filter?.searchable && (
            <>
              <input
                className="master-list__input"
                type="search"
                name={filter.key}
                list="master-options"
                aria-label={filter.label}
                placeholder={filter.label}
                onInput={(e) => e.currentTarget.setCustomValidity('')}
              />
              <datalist id="master-options">
                {choices.map(([id, label]) => (
                  <option key={id} value={label} />
                ))}
              </datalist>
            </>
          )}
          {filter && !filter.searchable && (
            <select
              name={filter.key}
              aria-label={filter.label}
              className="master-list__input"
            >
              <option value="">{filter.label}</option>
              {(filter.options || choices).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <select
            name="status"
            aria-label="Status"
            className="master-list__input master-list__status-filter"
            defaultValue=""
          >
            <option value="">
              All Status
            </option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button className="master-list__search-button">
            <Search size={18} />
            Search
          </button>
        </form>
        <MasterExportButton labels={headers} values={values} title={plural} />
      </div>
      <Status query={options} />
      <Status query={query} />
      <div className="master-list__table-wrap print:hidden">
        <table className="master-list__table">
          <thead>
            <tr>
              {[...headers, 'Actions'].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                {values[i].slice(0, -1).map((v, j) => (
                  <td key={headers[j]}>{v}</td>
                ))}
                <td>
                  <span className={`master-list__badge ${Number(r.status) === 1 ? 'is-active' : 'is-inactive'}`}>
                    <span className="master-list__status-dot" aria-hidden="true" />
                    {values[i].at(-1)}
                  </span>
                </td>
                <td>
                  <button
                    className="master-list__edit"
                    aria-label={'Edit ' + values[i][1]}
                    disabled={waiting || policy.noEdit?.(r)}
                    onClick={() => edit(r.id)}
                  >
                    <Pencil size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {query.data && !rows.length && (
              <tr>
                <td colSpan={headers.length + 1} className="master-list__empty">
                  <span className="master-list__empty-title">No {plural} found</span>
                  <span className="master-list__empty-help">Try adjusting your search or status filter.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {last > 1 && (
        <nav className="master-list__pagination" aria-label={plural + ' pages'}>
          <button disabled={page === 1} onClick={() => go(1)}>
            First
          </button>
          <button disabled={page === 1} onClick={() => go(page - 1)}>
            Back
          </button>
          {pages(page, last).map((n, i) =>
            n === '...' ? (
              <span key={'gap' + i}>...</span>
            ) : (
              <button
                className={page === n ? 'primary w-auto' : ''}
                aria-current={page === n ? 'page' : undefined}
                key={n}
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
      {editor}
    </section>
  )
}
