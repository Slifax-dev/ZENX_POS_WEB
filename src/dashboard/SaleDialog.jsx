import { useState, useRef, useEffect } from 'react'
import { Delete, X } from 'lucide-react'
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
      className={'sale-dialog' + (wide ? ' sale-wide' : '')}
      data-kind={kind}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      {kind !== 'customer' && (
        <div className="dialog-title">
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
  const [replace, initial] = useState(true)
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
  function press(k) {
    initial(false)
    if (k === 'delete') return set(amount.slice(0, -1))
    const prev = replace ? '' : amount
    if (k === '.' && prev.includes('.')) return
    set(k === '.' && !prev ? '0.' : prev + k)
  }
  return (
    <SaleDialog
      title={entry.title}
      close={close}
      kind={entry.discount ? 'discount' : entry.zero ? 'charges' : 'keypad'}
    >
      <form
        className="sale-keypad"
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
          <div className="discount-entry">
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
          <>
            <input
              aria-label={entry.title}
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                set(e.target.value)
                initial(false)
              }}
            />
            {!entry.zero && (
              <div className="digits">
                {[
                  '1',
                  '2',
                  '3',
                  '4',
                  '5',
                  '6',
                  '7',
                  '8',
                  '9',
                  '.',
                  '0',
                  'delete',
                ].map((k) => (
                  <button
                    type="button"
                    aria-label={k}
                    disabled={entry.whole && k === '.'}
                    onClick={() => press(k)}
                    key={k}
                  >
                    {k === 'delete' ? <Delete size={20} /> : k}
                  </button>
                ))}
              </div>
            )}
          </>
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
        <div className="dialog-footer">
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
          {(entry.discount || entry.zero) && (
            <button type="button" onClick={close}>
              Cancel
            </button>
          )}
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
      <div className="dialog-footer">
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
