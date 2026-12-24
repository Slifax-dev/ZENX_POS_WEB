import { useState } from 'react'
import { Badge, FileText, MapPin, Percent, Phone, Save, User } from 'lucide-react'
import { SaleDialog } from './SaleDialog'
import { BillingField, BillingActions } from './BillingFields'
import { Status } from './Tables'
import { result, useAction } from './operations'
import { postMethod } from '../api/axiosInstance'
import api from '../api/apiServices'

export function SalespersonDialog({ staff, initial, close, select }) {
  const [id, setId] = useState(initial)
  const people = staff.data?.salesMans || []
  const current = people.find(person => String(person.id) === id)
  return (
    <SaleDialog title="Add Salesman" close={close} kind="staff">
      <Status query={staff} />
      <form className="billing-form" onSubmit={event => {
        event.preventDefault()
        if (current) select(id)
      }}>
        <BillingField label="Salesman Code" icon={Badge} required>
          <select value={id} required onChange={event => setId(event.target.value)}>
            <option value="">Select Code</option>
            {people.map(person => <option key={person.id} value={person.id}>
              {person.smCode || person.smName}
            </option>)}
          </select>
        </BillingField>
        <BillingField label="Name" icon={User}>
          <input value={current?.smName || ''} readOnly />
        </BillingField>
        <BillingActions label="Select" close={close} disabled={!current} />
      </form>
    </SaleDialog>
  )
}

export function BillingCustomerDialog({ search, close, saved }) {
  const { busy, run } = useAction()
  const [error, setError] = useState('')
  const mobile = /^\d{1,10}$/.test(search) ? search : ''
  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const customerName = fields.customerName.trim()
    if (!customerName) return setError('Enter customer name')
    run(async () => {
      setError('')
      try {
        const body = {
          ...fields, customerName, gst: fields.gst.trim().toUpperCase(), city: '',
          discount: Number(fields.discount), customerType: 1, status: 1,
          creditLimit: 0, creditDays: 0, outstandingAmount: 0,
          birthday: '', anniversary: '', preferredTable: '',
        }
        const data = await result(postMethod(api.zenxposAddCustomer, body))
        saved(body, data?.id || data?.customerId)
      } catch (e) {
        setError(e.response?.data?.message || e.message)
      }
    })
  }
  return (
    <SaleDialog title="Add Customer" kind="customer" close={() => !busy && close()}>
      <form className="billing-form" onSubmit={submit}>
        <BillingField label="Mobile Number" icon={Phone} required>
          <input name="mobile" inputMode="tel" defaultValue={mobile} maxLength={10}
            pattern="[6-9][0-9]{9}" title="Enter a valid 10-digit mobile number" placeholder="Enter mobile number" required />
        </BillingField>
        <BillingField label="Customer Name" icon={User} required>
          <input name="customerName" defaultValue={mobile ? '' : search} placeholder="Enter customer name" required />
        </BillingField>
        <BillingField label="Address" icon={MapPin}>
          <input name="address" placeholder="Enter address" />
        </BillingField>
        <BillingField label="GST No" icon={FileText}>
          <input name="gst" maxLength={15} placeholder="Enter GST number" />
        </BillingField>
        <BillingField label="Discount %" icon={Percent}>
          <input type="number" name="discount" min="0" max="100" step="0.01" placeholder="Enter discount %" />
        </BillingField>
        {error && <p role="alert">{error}</p>}
        <BillingActions close={close} label="Save" icon={Save} busy={busy} />
      </form>
    </SaleDialog>
  )
}
