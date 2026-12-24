import { useState } from 'react'
import { Banknote, Save } from 'lucide-react'
import { SaleDialog } from './SaleDialog'
import { BillingField, BillingActions } from './BillingFields'

export default function AdditionalChargesModal({ initialValue, onSave, close }) {
  const [amount, setAmount] = useState(() => Number(initialValue) > 0 ? String(initialValue) : '')
  const valid = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})?$/.test(amount) &&
    Number.isFinite(Number(amount))

  return (
    <SaleDialog kind="charges" title="Additional Charges" close={close}>
      <form className="billing-form" onSubmit={(event) => {
        event.preventDefault()
        if (!valid) return
        onSave(Number(amount) ? String(Number(amount)) : '')
        close()
      }}>
        <BillingField label="Charges" icon={Banknote} required>
          <input
              inputMode="decimal"
              placeholder="Enter Charges"
              value={amount}
              aria-invalid={!valid}
              onChange={(event) => setAmount(event.target.value)}
            />
        </BillingField>
        {!valid && <p role="alert">Enter a non-negative amount with up to two decimal places.</p>}
        <BillingActions close={close} label="Save" icon={Save} disabled={!valid} />
      </form>
    </SaleDialog>
  )
}
