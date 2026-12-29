import './BillingModals.css'
import { useState, useRef, useEffect } from 'react'
import { BillingField, BillingActions } from './BillingFields'
import { X, Delete, IndianRupee, Percent, BadgeCheck, Check, CircleAlert } from 'lucide-react'
export function SaleDialog({
  title,
  close,
  children,
  wide = false,
  kind = '',
  icon: Icon,
}) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    const input =
      node.querySelector('input:not([readonly]):not([type=radio]):not([disabled])')
    input?.focus()
    if (input && ['text', 'tel', 'search'].includes(input.type)) input.select()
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
        kind === 'amount' && 'w-[350px]!',
        kind === 'receipt' && 'open:flex flex-col w-[640px]! h-[94dvh] max-h-[94dvh]!',
      ].filter(Boolean).join(' ')}
      data-kind={kind}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="dialog-title flex items-center justify-between gap-2 sticky top-0 bg-(--dropdown-bg) py-[7px] z-2 [border-bottom:var(--line)] mb-2 [&_button]:p-[5px]! [&_button]:min-h-[30px]!">
          <h3>{Icon && <Icon size={19} />}{title}</h3>
          <button type="button" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
      </div>
      {children}
    </dialog>
  )
}
export function AmountEntry({ entry, close }) {
  const [amount, set] = useState(String(entry.value ?? ''))
  const [percent, toggle] = useState(!!entry.percent)
  const fresh = useRef(true)
  const number = Number(amount)
  const valid = /^\d+(\.\d*)?$/.test(amount) && Number.isFinite(number) &&
    (entry.discount ? number <= (percent ? 100 : entry.max) : number > 0) &&
    (!entry.whole || Number.isInteger(number)) && (!entry.limit || number <= entry.limit)
  const press = key => {
    const value = fresh.current ? '' : amount
    fresh.current = false
    if (key === 'delete') set(value.slice(0, -1))
    else if (key === '.') {
      if (!value.includes('.')) set((value || '0') + '.')
    } else set(value + key)
  }
  return (
    <SaleDialog title={entry.discount ? 'Add Discount' : entry.title} close={close}
      kind={entry.discount ? 'discount' : 'amount'}>
      <form className="billing-form" onSubmit={event => {
        event.preventDefault()
        if (!valid) return
        close()
        entry.onSave(percent ? amount + '%' : entry.discount ? amount : number)
      }}>
        {entry.discount ? (
          <div className="discount-entry">
            {[true, false].map(p => (
              <BillingField key={String(p)} required icon={p ? Percent : IndianRupee}
                label={p ? 'Discount %' : 'Discount value'}>
                <input inputMode="decimal" value={percent === p ? amount : ''}
                  placeholder={p ? 'Enter discount %' : 'Enter discount value'}
                  onChange={event => { toggle(p); set(event.target.value) }}
                  onFocus={event => event.target.select()} />
              </BillingField>
            ))}
            {entry.applied && (
              <div className="applied-discount">
                <BadgeCheck size={18} />{entry.applied}
                <button type="button" onClick={() => { close(); entry.onSave('0') }}>Remove</button>
              </div>
            )}
          </div>
        ) : (
          <>
            <input className="keypad-value" aria-label={entry.title}
              inputMode={entry.whole ? 'numeric' : 'decimal'} value={amount}
              onChange={event => { fresh.current = false; set(event.target.value) }} />
            <div className="billing-keypad">
              {['1','2','3','4','5','6','7','8','9','.','0','delete'].map(key => (
                <button type="button" key={key} disabled={key === '.' && entry.whole}
                  aria-label={key === 'delete' ? 'Backspace' : key} onClick={() => press(key)}>
                  {key === 'delete' ? <Delete size={20} /> : key}
                </button>
              ))}
              <button aria-label="Done" className="primary" disabled={!valid}><Check size={22} /></button>
            </div>
          </>
        )}
        {!valid && <p role="alert">{entry.discount ? 'Check the discount limit.'
          : entry.whole ? 'Enter a whole quantity.' : entry.limit ? 'Maximum quantity ' + entry.limit
          : 'Enter a valid value.'}</p>}
        {entry.discount && <BillingActions close={close} label="Apply" disabled={!valid} />}
      </form>
    </SaleDialog>
  )
}

export function ConfirmSale({ question, close }) {
  return (
    <SaleDialog kind="confirm" title={question.title} close={close}>
      <CircleAlert className="billing-status-icon" size={36} />
      <p>{question.message}</p>
      {question.details}
      <div className="dialog-footer">
        <button onClick={close}><X size={16} />Cancel</button>
        <button
          className="primary"
          onClick={() => {
            close()
            question.onYes()
          }}
        >
          <Check size={16} />{question.confirmLabel || 'Confirm'}
        </button>
      </div>
    </SaleDialog>
  )
}
