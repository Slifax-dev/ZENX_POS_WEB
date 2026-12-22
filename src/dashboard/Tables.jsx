export function Status({ query }) {
  if (query.loading) return <p role="status">Loading…</p>
  if (query.error)
    return (
      <p role="alert">
        {query.error} <button onClick={query.refresh}>Retry</button>
      </p>
    )
}
export function Table({ rows = [], columns, actions }) {
  if (!rows.length) return <p>No records found.</p>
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
