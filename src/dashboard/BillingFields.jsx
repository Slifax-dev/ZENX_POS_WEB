import { CalendarDays, Check, FileText, Phone, Printer, Save, User, X } from 'lucide-react'
import { useState } from 'react'
import { format, subDays } from 'date-fns'
import { businessToday } from '../utils/serverClock'
import { today, displayDate } from './operations'

export function BillingField({ label, icon: Icon, children, required = false }) {
  return (
    <label className="billing-field">
      <span>{label}{required && <span className="required-mark"> *</span>}</span>
      <span className="billing-input">
        <span><Icon size={17} aria-hidden="true" /></span>
        {children}
      </span>
    </label>
  )
}

export function BillingActions({ close, label, icon: Icon = Check, disabled, busy }) {
  return (
    <div className="billing-actions">
      <button type="button" disabled={busy} onClick={close}><X size={16} />Cancel</button>
      <button type="submit" className="primary" disabled={disabled || busy}>
        <Icon size={16} />{label}
      </button>
    </div>
  )
}

export function SuspendFields({ customer, close }) {
  return (
    <>
      <BillingField label="Mobile Number" icon={Phone}>
        <input name="customerMobile" placeholder="Enter mobile number" inputMode="tel"
          maxLength={10} defaultValue={customer?.mobile} pattern="[0-9]{10}" />
      </BillingField>
      <BillingField label="Customer Name" icon={User}>
        <input name="customerName" placeholder="Enter customer name" defaultValue={customer?.customerName} />
      </BillingField>
      <small className="required-mark">*Any one field is mandatory</small>
      <BillingActions close={close} label="Save" icon={Save} />
    </>
  )
}

export function BillDateFields({ kind, previous, close }) {
  const reprint = kind === 'Reprint'
  const current = today()
  const yesterday = format(subDays(businessToday(), 1), 'yyyy-MM-dd')
  const last = reprint && previous?.date ? displayDate(previous.date) : current
  const [past, setPast] = useState(last < current)
  const [date, setDate] = useState(last < current ? last : yesterday)
  return (
    <>
      <div className="billing-date-options" role="radiogroup" aria-label="Date">
        <b>Date:</b>
        {[false, true].map(previousDay => (
          <label key={String(previousDay)}>
            <input type="radio" checked={past === previousDay}
              onChange={() => setPast(previousDay)} />
            {previousDay ? 'Previous Date' : 'Current Date'}
          </label>
        ))}
      </div>
      <BillingField label="Bill Date" icon={CalendarDays} required>
        <input required type="date" name="date" max={past ? yesterday : current}
          value={past ? date : current} readOnly={!past} onChange={e => setDate(e.target.value)} />
      </BillingField>
      <BillingField label="Bill.No" icon={FileText} required>
        <input required type="number" inputMode="numeric" min="1" name="number"
          placeholder="Enter Bill.No" defaultValue={reprint ? previous?.number : undefined} />
      </BillingField>
      <BillingActions close={close} label={kind === 'Cancel bill' ? 'Cancel Bill' : kind}
        icon={reprint ? Printer : Check} />
    </>
  )
}
