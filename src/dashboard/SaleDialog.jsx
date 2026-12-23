import { useState, useRef, useEffect } from 'react'
import { X } from 'lucide-react'
export function SaleDialog({
  title,
  close,
  children,
  wide = false,
  kind = '',
}) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    const input =
      [...node.querySelectorAll('input')].find((i) => i.value) ||
      node.querySelector('input')
    input?.focus()
    input?.select()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={[
        'sale-dialog m-auto max-h-[90dvh] max-w-[95vw] overflow-auto overscroll-contain rounded-2xl [border:var(--line)] bg-(--dropdown-bg) text-(--text-color) px-3 pb-3 shadow-[0_15px_65px_#0004] backdrop:bg-[#030c1ca6] print:hidden! print:backdrop:hidden!',
        '[&_h4]:font-semibold [&_h4]:text-sm [&_h4]:mt-2 [&_h4]:mb-[5px] [&_fieldset]:min-w-0',
        wide ? 'sale-wide w-[890px]' : 'w-[480px]',
        kind === 'payment' && 'w-[570px]!',
        kind === 'customer' && 'pt-[15px]',
        kind === 'lookup' && '[&_form]:grid! [&_form]:grid-cols-1 [&_form]:items-stretch!',
        (kind === 'amount' || kind === 'charges') && 'w-[350px]!',
        kind === 'receipt' && 'open:flex flex-col has-[[data-thermal]]:w-[420px]!',
      ].filter(Boolean).join(' ')}
      data-kind={kind}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      {kind !== 'customer' && (
        <div className="dialog-title flex items-center justify-between gap-2 sticky top-0 bg-(--dropdown-bg) py-[7px] z-2 [border-bottom:var(--line)] mb-2 [&_button]:p-[5px]! [&_button]:min-h-[30px]!">
          <h3>{title}</h3>
          <button type="button" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
      )}
      {children}
    </dialog>
  )
}
export function AmountEntry({ entry, close }) {
  const [amount, set] = useState(String(entry.value ?? ''))
  const [percent, toggle] = useState(!!entry.percent)
  const number = Number(amount)
  const valid =
    /^\d+(\.\d*)?$/.test(amount) &&
    Number.isFinite(number) &&
    (entry.discount
      ? number <= (percent ? 100 : entry.max)
      : entry.zero
      ? number >= 0
      : number > 0) &&
    (!entry.whole || Number.isInteger(number)) &&
    (!entry.zero || /^\d+(\.\d{0,2})?$/.test(amount)) &&
    (!entry.limit || number <= entry.limit)
  return (
    <SaleDialog
      title={entry.title}
      close={close}
      kind={entry.discount ? 'discount' : entry.zero ? 'charges' : 'amount'}
    >
      <form
        className="sale-entry grid! grid-cols-1 gap-1.5! [&_input]:w-full [&>.dialog-footer]:mt-0"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) {
            close()
            entry.onSave(
              percent ? amount + '%' : entry.discount ? amount : number
            )
          }
        }}
      >
        {entry.discount ? (
          <div className="discount-entry grid gap-1.5 [&_input]:text-[15px]! [&_input]:text-left">
            {[true, false].map((p) => (
              <label key={String(p)}>
                {p ? 'Discount %' : 'Discount value'}
                <input
                  type="text"
                  inputMode="decimal"
                  value={percent === p ? amount : ''}
                  placeholder={p ? 'Enter discount %' : 'Enter discount value'}
                  onChange={(e) => {
                    toggle(p)
                    set(e.target.value)
                  }}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            ))}
          </div>
        ) : (
          <input
            className="text-2xl! text-right" aria-label={entry.title}
            inputMode={entry.whole ? 'numeric' : 'decimal'}
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        )}
        {!valid && (
          <p role="alert">
            {entry.discount
              ? 'Check the discount limit.'
              : entry.whole
              ? 'Enter a whole quantity.'
              : entry.limit
              ? 'Maximum quantity ' + entry.limit
              : 'Enter a valid value.'}
          </p>
        )}
        <div className="dialog-footer flex items-center justify-end mt-2 w-full gap-1.5 [&_button]:flex-1 [&_button]:min-w-0">
          {entry.discount && (
            <button
              type="button"
              onClick={() => {
                close()
                entry.onSave('0')
              }}
            >
              Clear
            </button>
          )}
          <button type="button" onClick={close}>Cancel</button>
          <button className="primary" disabled={!valid}>
            {entry.discount ? 'Apply' : entry.zero ? 'Save' : 'Done'}
          </button>
        </div>
      </form>
    </SaleDialog>
  )
}

export function ConfirmSale({ question, close }) {
  return (
    <SaleDialog title={question.title} close={close}>
      <p>{question.message}</p>
      <div className="dialog-footer flex items-center justify-end mt-2 w-full gap-1.5 [&_button]:flex-1 [&_button]:min-w-0">
        <button onClick={close}>Cancel</button>
        <button
          className="primary"
          onClick={() => {
            close()
            question.onYes()
          }}
        >
          Confirm
        </button>
      </div>
    </SaleDialog>
  )
}
