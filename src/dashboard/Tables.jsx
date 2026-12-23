export function Status({ query }) {
  if (query.loading) return <p role="status">Loading…</p>
  if (query.error)
    return (
      <p role="alert">
        {query.error} <button onClick={query.refresh}>Retry</button>
      </p>
    )
}
export function Table({ rows = [], columns, actions, grid }) {
  if (!rows.length) return <p className="table-empty-state">No records found.</p>
  if (grid)
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((r, i) => (
          <article className="retail-panel space-y-2" key={i}>
            {Object.entries(columns).map(([k, title]) => (
              <div className="flex justify-between gap-2" key={k}>
                <strong>{title}</strong>
                <span>{r[k]}</span>
              </div>
            ))}
            {actions?.(r, i)}
          </article>
        ))}
      </div>
    )
  return (
    <div className="overflow-x-auto">
      <table>
        <thead>
          <tr>
            {Object.values(columns).map((c) => (
              <th key={c}>{c}</th>
            ))}
            {actions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {Object.keys(columns).map((k) => (
                <td key={k}>{r[k] ?? '—'}</td>
              ))}
              {actions && <td>{actions(r, i)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function Pager({ page, setPage, info }) {
  const last = Number(
    info?.lastPage ||
      info?.totalPages ||
      Math.ceil(info?.totalRecords / (info?.perPage || 10))
  )
  if (!(last > 1) && page === 1) return null
  return (
    <div className="tools">
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>{' '}
      Page {page} of {last || page}{' '}
      <button
        disabled={!last || page >= last}
        onClick={() => setPage(page + 1)}
      >
        Next
      </button>
    </div>
  )
}
