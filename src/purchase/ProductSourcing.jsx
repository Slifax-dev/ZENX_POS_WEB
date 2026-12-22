import { useState } from 'react'
import { Status } from '../dashboard/Tables'
import { money } from '../dashboard/operations'
import { usePurchaseData } from './productSourcingData'
export function ProductPurchaseSection({
  productId,
  rows,
  source,
  change,
  unit,
}) {
  const [term, set] = useState('')
  const options = usePurchaseData('suppliers/options')
  const ids = source.suppliers.map((s) => String(s.id))
  const insights = usePurchaseData(ids.length ? 'suppliers/insights' : null, {
    supplierIds: ids.join(','),
    ...(productId ? { productId } : {}),
  })
  const search = term.trim().toLowerCase()
  const matches = (options.data || []).filter(
    (s) =>
      !ids.includes(String(s.id)) &&
      [s.name, s.code, s.gstin].some((v) =>
        String(v || '')
          .toLowerCase()
          .includes(search)
      )
  )
  return (
    <>
      <div className="tools">
        <label>
          Suppliers ({ids.length}/20)
          <input
            type="search"
            value={term}
            placeholder="Search name, code or GST"
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {source.suppliers.map((s) => (
          <button
            key={s.id}
            onClick={() =>
              change({
                ...source,
                suppliers: source.suppliers.filter((r) => r.id !== s.id),
              })
            }
          >
            {s.name} ×
          </button>
        ))}
      </div>
      <Status query={options} />
      {search.length >= 3 ? (
        <div className="tools max-h-40 overflow-auto">
          {matches.length
            ? matches.map((s) => (
                <button
                  key={s.id}
                  disabled={ids.length >= 20}
                  onClick={() => {
                    change({ ...source, suppliers: [...source.suppliers, s] })
                    set('')
                  }}
                >
                  + {s.name} {s.code}
                </button>
              ))
            : 'No suppliers found'}
        </div>
      ) : (
        <small>Enter at least three characters to find a supplier.</small>
      )}
      <Status query={insights} />
      {insights.data?.map((r) => (
        <details key={r.supplierId}>
          <summary>
            {r.name} · Discount {r.discountPercent || 0}% · Credit{' '}
            {r.creditDays || 0} days · Last purchase {r.lastPurchaseDate || '—'}
          </summary>
          <p>
            {r.code} {r.mobile} {r.active ? '' : 'Inactive'}
          </p>
          {r.prices?.map((p) => (
            <p key={p.variantId}>
              {p.packSize} · {p.rate == null ? 'Not bought yet' : money(p.rate)}{' '}
              {p.date} {p.document}
            </p>
          ))}
          <p>Supplies {r.productCount} products</p>
          <div className="tools">
            {r.products?.map((p, i) => (
              <span key={i}>{p.name || p.productFullName}</span>
            ))}
          </div>
        </details>
      ))}
      <h3>Reorder levels & conversion</h3>
      <small>
        Conversion is the number of {unit || 'units'} in one purchase unit.
      </small>
      {rows.map((v) => {
        const key = v.variantId || v.variantCode
        const row = source.rows[key] || {}
        return (
          <div className="product-grid" key={key}>
            <strong>
              {v.variantCode} · {v.packSize}
            </strong>
            {Object.entries({
              minStock: 'Min Qty',
              maxStock: 'Max Qty',
              purchaseUnit: 'Purchase Unit',
              conversion: 'Conversion',
            }).map(([field, label]) => (
              <label key={field}>
                {label}
                <input
                  maxLength={30}
                  value={
                    row[field] ??
                    (field === 'conversion'
                      ? 1
                      : field === 'purchaseUnit'
                      ? ''
                      : 0)
                  }
                  onChange={(e) =>
                    change({
                      ...source,
                      rows: {
                        ...source.rows,
                        [key]: { ...row, [field]: e.target.value },
                      },
                    })
                  }
                />
              </label>
            ))}
          </div>
        )
      })}
    </>
  )
}
