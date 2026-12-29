import { useState } from 'react'
import { Banknote, CreditCard, IndianRupee, Printer, Smartphone, Wallet, X } from 'lucide-react'
import { SaleDialog } from './SaleDialog'
import { money } from './operations'
import {
  modeId,
  isCashMode,
  defaultMode,
  defaultAmounts,
  selectMode,
  typeAmount,
  summarize,
} from './tenders'

const iconOf = (name) =>
  /cash$/i.test(name) ? Banknote : /upi/i.test(name) ? Smartphone : /card/i.test(name) ? CreditCard : Wallet

export function PaymentDialog({ modes, base, items, qty, busy, locked, blocked, uncertain, confirm, close }) {
  const [edited, setAmounts] = useState(null)
  const [picked, pick] = useState(null)
  const amounts = edited ?? defaultAmounts(base, modes)
  const fallback = defaultMode(modes)
  const selectedId = picked ?? (fallback && modeId(fallback))
  const selected = modes.find((m) => modeId(m) === selectedId)
  const sum = summarize(amounts, base, modes)

  return (
    <SaleDialog title="Payment Summary" kind="payment" close={close}>
      <div className="payment-count">
        <span>Items <b>{items}</b></span>
        <span>Qty <b>{qty}</b></span>
      </div>
      <fieldset disabled={locked}>
        <div className="payment-head">
          <h4>Payment Method</h4>
          <button type="button" onClick={() => { setAmounts(null); pick(null) }}>Clear All</button>
        </div>
        <div className="mode-buttons">
          {modes.map((m) => {
            const Icon = iconOf(m.paymentMode)
            const amount = Number(amounts[modeId(m)]) || 0
            return (
              <button
                type="button"
                key={modeId(m)}
                aria-pressed={modeId(m) === selectedId}
                onClick={() => {
                  setAmounts(selectMode(amounts, selectedId, m, base, modes))
                  pick(modeId(m))
                }}
              >
                <Icon size={17} />
                {m.paymentMode}
                {amount > 0 && <small>₹{amount.toFixed(isCashMode(m) ? 0 : 2)}</small>}
              </button>
            )
          })}
        </div>
        <div className="tendered-head">
          <label htmlFor="tendered">Amount Tendered · {selected?.paymentMode || 'Payment'}</label>
          <div>
            <span>Tendered: {money(sum.paid)}</span>
            <span>Due: <b data-due={sum.due > 0}>{money(sum.due)}</b></span>
          </div>
        </div>
        <div className="tendered-box">
          <i><IndianRupee size={17} /></i>
          <input
            id="tendered"
            type="text"
            inputMode={isCashMode(selected) ? 'numeric' : 'decimal'}
            autoComplete="off"
            placeholder="0.00"
            disabled={!selected}
            value={amounts[selectedId] ?? ''}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setAmounts(typeAmount(amounts, selected, e.target.value, base, modes))}
          />
          <div className="change-cash">
            <span>Change Cash</span>
            <b>{money(sum.change)}</b>
          </div>
        </div>
        {sum.over && <p role="alert">Amount is more than the bill. Press Clear All.</p>}
        <div className="dialog-footer">
          <button type="button" onClick={close}><X size={16} />Cancel</button>
          <button
            type="button"
            className="primary"
            disabled={blocked || !sum.used.length || sum.due > 0 || sum.over || !(sum.total > 0)}
            onClick={() => confirm(sum)}
          >
            <Printer size={16} />{busy ? 'Saving & Printing...' : 'Confirm Payment & Print Bill'}
          </button>
        </div>
      </fieldset>
      {uncertain && <p role="alert">Check recent orders before retrying.</p>}
    </SaleDialog>
  )
}
