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
        className="line-value text-[length:inherit]! min-h-7! py-0.5! px-[5px]! text-right rounded-[5px]! text-(--module-link)! bg-(--input-bg)! font-semibold"
        data-edit={field}
        data-row-key={row.key}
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
      className="line-input text-[length:inherit]! min-h-7! py-0.5! px-[5px]! text-right rounded-[5px]! w-[6ch] min-w-[60px] outline-2 outline-(--blue) bg-(--dropdown-bg)!"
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
    <div className="empty-cart min-h-[230px] max-[851px]:min-h-[150px] grid justify-items-center content-center gap-1.5 text-(--muted-color) text-sm whitespace-normal text-center [&_strong]:text-(--text-color) [&_strong]:text-[17px]">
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
    <div className="cart-lines overflow-auto flex-1 min-h-0 scroll-pt-10 overscroll-contain [&_[aria-selected]]:cursor-pointer [&_[aria-selected=true]]:bg-(--module-selected)! [&_[aria-selected=true]]:shadow-[inset_3px_0_var(--blue)] [&_[data-void=true]]:bg-(--module-error-bg)! [&_[data-void=true]]:text-(--module-danger)! [&_[data-void=true]_strong]:line-through [&_[data-void=true]_.line-math]:line-through [&_em]:text-[10px] [&_em]:font-bold [&_em]:ml-[5px] [&_em]:not-italic" ref={list}>
      {grid ? (
        <div className="bill-cards grid gap-[5px] p-1.5" role="listbox" aria-label="Bill products">
          {!lines.length && empty}
          {lines.map((row) => {
            const size =
              row.sizeName ||
              row.size ||
              [row.packSize, row.unitTypeName].filter(Boolean).join(' ')
            const color = row.colourName || row.colorName || row.colour
            return (
              <article className="grid grid-cols-[minmax(0,1fr)_auto_minmax(115px,1fr)] items-center gap-y-1 gap-x-2.5 py-2 px-2.5 [border:var(--line)] rounded-lg bg-(--input-bg) text-[13px] hover:border-(--blue) @max-[636px]:grid-cols-[minmax(0,1fr)_auto]" role="option" key={row.key} {...props(row)}>
                <div className="card-identity flex items-start min-w-0 gap-[7px]">
                  <b className="rounded-[5px] px-1.5 py-0.5 text-[11px] bg-(--dropdown-bg) text-(--module-link)">{row.serial}</b>
                  <div>
                    <div className="card-name flex items-center flex-wrap gap-1 wrap-anywhere">
                      {cell(row, 'productFullName')}
                      {[color, size].map((tag, i) =>
                        tag ? <small className="rounded-[5px] px-1.5 py-0.5 text-[11px] bg-(--dropdown-bg) text-(--module-link)" key={i}>{tag}</small> : null
                      )}
                    </div>
                    <div className="card-codes text-[11px] text-(--muted-color) font-medium wrap-anywhere">
                      {row.productCode}
                      {row.eanCode && ' · ' + row.eanCode}
                    </div>
                  </div>
                </div>
                <div className="line-math flex items-center gap-[7px] [&_span]:text-[11px] [&_span]:text-(--muted-color) [&_span]:font-medium @max-[636px]:[grid-area:2/1/3/-1] @max-[636px]:pl-[26px]">
                  <span>Price</span>
                  {cell(row, 'salePrice')}
                  <span>×</span>
                  <span>Qty</span>
                  {cell(row, 'qty')}
                </div>
                <div className="card-amount @max-[636px]:[grid-area:1/2] flex items-center gap-[7px] justify-end text-[15px] flex-wrap [&_button]:p-1! [&_button]:min-h-[26px]! [&_button]:text-(--module-link)! [&_button]:border-0! [&_button]:bg-transparent!">
                  <strong>{money(row.lineTotal)}</strong>
                  <button
                    aria-label={'View details for ' + row.productFullName}
                    onClick={() => details(row)}
                  >
                    <Info size={17} />
                  </button>
                </div>
                <div className="line-meta text-[11px] text-(--muted-color) font-medium flex items-center col-span-full pl-7 gap-3.5 empty:hidden @max-[481px]:pl-0 @max-[481px]:gap-[5px] @max-[481px]:flex-wrap [&_strong]:ml-auto [&_strong]:rounded-[5px] [&_strong]:px-1.5 [&_strong]:py-0.5 [&_strong]:text-[11px] [&_strong]:bg-(--module-success-bg) [&_strong]:text-(--module-success)">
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
        <table className="bill-table [&_th]:sticky! [&_th]:top-0 [&_th]:z-1 [&_th]:bg-(--dropdown-bg)! [&_:is(th,td)]:px-[clamp(5px,1cqw,12px)]! [&_:is(th,td)]:py-1! [&_:is(th,td)]:text-[13px]! [&_:is(th,td)]:h-9 @max-[636px]:[&_:is(th,td)]:p-[5px]! @max-[636px]:[&_:is(th,td)]:text-xs! [&_td_strong]:whitespace-normal [&_td_strong]:wrap-anywhere [&_td_strong]:inline-block [&_td_strong]:min-w-[105px] [&_td_strong]:font-semibold">
          <thead>
            <tr>
              {Object.entries(columns).map(([k, label]) => (
                <th key={k} className={numeric.has(k) ? 'numeric text-right! tabular-nums' : ''}>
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
                  <td key={k} className={numeric.has(k) ? 'numeric text-right! tabular-nums' : ''}>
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
