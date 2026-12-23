import { useRef, useEffect, useState } from 'react'
import { Info, ShoppingBag } from 'lucide-react'
import { money } from './operations'
import { displayLine, billColumns } from './billingPreferences'

const numeric = new Set([
  'qty',
  'mrp',
  'salePrice',
  'discountAmount',
  'discountPercentage',
  'gstAmount',
  'gstPercentage',
  'lineTotal',
])
function Editable({ row, field, enabled, select, save }) {
  const [draft, setDraft] = useState(null)
  const original = Number(row[field])
  const cancel = useRef(false)
  const qty = field === 'qty'
  const label =
    (qty ? 'Quantity' : 'Sale price') + ' for ' + row.productFullName
  const text = qty ? String(original) : original.toFixed(2)
  if (!enabled) return text
  if (draft === null)
    return (
      <button
        className="line-value"
        aria-label={label}
        onClick={() => {
          select()
          cancel.current = false
          setDraft(String(original))
        }}
      >
        {text}
      </button>
    )
  return (
    <input
      autoFocus
      type="text"
      aria-label={label}
      inputMode="decimal"
      className="line-input"
      value={draft}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault()
          e.stopPropagation()
          cancel.current = e.key === 'Escape'
          e.currentTarget.blur()
        }
      }}
      onBlur={() => {
        setDraft(null)
        if (!cancel.current && Number(draft) !== original)
          save(row, field, draft)
      }}
    />
  )
}

export function BillItems({
  rows,
  config,
  selected,
  choose,
  canPrice,
  save,
  details,
  grid,
}) {
  const columns = billColumns(config)
  const list = useRef(null)
  useEffect(() => {
    const target = list.current?.querySelector('[aria-selected=true]')
    if (target) target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected, grid])
  const lines = rows.map(displayLine)
  const empty = (
    <div className="empty-cart">
      <ShoppingBag size={38} />
      <strong>Your bill is empty</strong>
      <p>Scan a barcode or search for an item to start billing.</p>
    </div>
  )
  function props(row) {
    const active = selected === row.key
    return {
      tabIndex: 0,
      'aria-selected': active,
      'data-void': !!Number(row.voidFlag),
      onClick: () => choose(row.key),
      onKeyDown: (e) => {
        if (e.target !== e.currentTarget) return
        if (['Enter', ' '].includes(e.key)) {
          e.preventDefault()
          choose(row.key)
        }
        if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault()
          const next =
            e.key === 'ArrowDown'
              ? e.currentTarget.nextElementSibling
              : e.currentTarget.previousElementSibling
          next?.focus()
          next?.click()
        }
      },
    }
  }
  function cell(row, k) {
    if (k === 'qty' || k === 'salePrice')
      return (
        <Editable
          row={row}
          field={k}
          enabled={!Number(row.voidFlag) && (k === 'qty' || canPrice(row))}
          select={() => choose(row.key)}
          save={save}
        />
      )
    if (k === 'productFullName')
      return (
        <>
          <strong>{row.productFullName}</strong>
          {!!Number(row.voidFlag) && <em>VOID</em>}
        </>
      )
    return row[k] ?? '—'
  }
  return (
    <div className="cart-lines" ref={list}>
      {grid ? (
        <div className="bill-cards" role="listbox" aria-label="Bill products">
          {!lines.length && empty}
          {lines.map((row) => {
            const size =
              row.sizeName ||
              row.size ||
              [row.packSize, row.unitTypeName].filter(Boolean).join(' ')
            const color = row.colourName || row.colorName || row.colour
            return (
              <article role="option" key={row.key} {...props(row)}>
                <div className="card-identity">
                  <b>{row.serial}</b>
                  <div>
                    <div className="card-name">
                      {cell(row, 'productFullName')}
                      {[color, size].map((tag, i) =>
                        tag ? <small key={i}>{tag}</small> : null
                      )}
                    </div>
                    <div className="card-codes">
                      {row.productCode}
                      {row.eanCode && ' · ' + row.eanCode}
                    </div>
                  </div>
                </div>
                <div className="line-math">
                  <span>Price</span>
                  {cell(row, 'salePrice')}
                  <span>×</span>
                  <span>Qty</span>
                  {cell(row, 'qty')}
                </div>
                <div className="card-amount">
                  <strong>{money(row.lineTotal)}</strong>
                  <button
                    aria-label={'View details for ' + row.productFullName}
                    onClick={() => details(row)}
                  >
                    <Info size={17} />
                  </button>
                </div>
                <div className="line-meta">
                  {columns.mrp && row.mrp != null && (
                    <span>
                      MRP{' '}
                      <span
                        className={
                          Number(row.mrp) > row.salePrice ? 'line-through' : ''
                        }
                      >
                        {money(row.mrp)}
                      </span>
                    </span>
                  )}
                  {columns.variantCode && row.variantCode && (
                    <span>V.Code {row.variantCode}</span>
                  )}
                  {Number(row.discountAmount) > 0 ||
                  Number(row.discountPercentage) > 0 ? (
                    <strong>
                      Discount{' '}
                      {Number(row.discountPercentage) > 0
                        ? row.discountPercentage + '% '
                        : ''}
                      {Number(row.discountAmount) > 0
                        ? money(row.discountAmount) + ' OFF'
                        : ''}
                    </strong>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <table className="bill-table">
          <thead>
            <tr>
              {Object.entries(columns).map(([k, label]) => (
                <th key={k} className={numeric.has(k) ? 'numeric' : ''}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!lines.length && (
              <tr>
                <td colSpan={Object.keys(columns).length}>{empty}</td>
              </tr>
            )}
            {lines.map((row) => (
              <tr key={row.key} {...props(row)}>
                {Object.keys(columns).map((k) => (
                  <td key={k} className={numeric.has(k) ? 'numeric' : ''}>
                    {cell(row, k)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
