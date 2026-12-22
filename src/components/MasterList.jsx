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
    Number(r.status) === 1 ? 'Active' : 'In-Active',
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
    <section className="pos-page retail-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2>{plural}</h2>
          <p className="text-sm text-[var(--muted-color)]">
            Create or Manage {plural}
          </p>
        </div>
        <div className="tools items-center!">
          {policy.actions}
          <button
            className="primary inline-flex w-auto shrink-0 items-center gap-2"
            disabled={waiting || policy.noAdd}
            onClick={() => setModal({})}
          >
            <Plus size={18} />
            Add New {title}
          </button>
        </div>
      </div>
      {policy.dialog}
      {policy.banner}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <form onSubmit={search} className="min-w-0 max-w-full">
          <input
            type="search"
            className="w-64 min-w-0"
            name="searchStr"
            aria-label={'Search ' + plural}
            placeholder={'Search by ' + title + ' Name'}
          />
          {filter?.searchable && (
            <>
              <input
                className="w-40 min-w-0"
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
              className="w-40"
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
            className="w-36"
            defaultValue="any"
          >
            <option disabled value="any">
              Status
            </option>
            <option value="1">Active</option>
            <option value="0">In-Active</option>
            <option value="">Both</option>
          </select>
          <button className="primary inline-flex w-auto items-center gap-2">
            <Search size={18} />
            Search
          </button>
        </form>
        <MasterExportButton labels={headers} values={values} title={plural} />
      </div>
      <Status query={options} />
      <Status query={query} />
      <div className="overflow-x-auto rounded-xl print:hidden">
        <table className="w-full [&_th]:py-2! [&_td:not([colspan])]:py-1!">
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
                  <span
                    className="rounded-full px-3 py-1 text-xs font-semibold text-white"
                    style={{
                      background:
                        Number(r.status) === 1 ? 'var(--blue)' : 'var(--red)',
                    }}
                  >
                    {values[i].at(-1)}
                  </span>
                </td>
                <td>
                  <button
                    className="grid size-8 min-h-8! place-items-center p-0!"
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
                <td colSpan={headers.length + 1} className="text-center">
                  No {plural} Found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {last > 1 && (
        <nav className="tools justify-center" aria-label={plural + ' pages'}>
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
