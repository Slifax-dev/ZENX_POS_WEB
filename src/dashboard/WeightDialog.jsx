import { useEffect, useRef, useState } from 'react'
import { Scale, RefreshCw } from 'lucide-react'
import { SaleDialog } from './SaleDialog'
import { BillingField, BillingActions } from './BillingFields'
import { readScale } from './scale'
import { money, result } from './operations'
import { getMethod } from '../api/axiosInstance'
import api from '../api/apiServices'

export function WeightDialog({ item, close, save }) {
  const [weight, setWeight] = useState('')
  const [reading, setReading] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  async function connect() {
    const controller = new AbortController()
    request.current = controller
    setError('')
    setReading(null)
    setBusy(true)
    try {
      const value = await readScale(
        () => result(getMethod(api.zenxposGetHardwareSettings)),
        { signal: controller.signal, onFrame: (_, kg) => {
          if (!controller.signal.aborted && kg != null) setReading(kg)
        } }
      )
      if (!controller.signal.aborted) setWeight(String(value))
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message)
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  const valid = Number(weight) > 0 && Number.isFinite(Number(weight))
  return (
    <SaleDialog title="Weight Item" icon={Scale} close={close}>
      <form className="billing-form" onSubmit={event => {
        event.preventDefault()
        if (busy || !valid) return
        close()
        save(Number(weight))
      }}>
        <strong>{item.productFullName || item.productName}</strong>
        <div className="weight-summary"><span>Rate per kg</span><b>{money(item.salePrice)}</b></div>
        <div className="scale-display">
          <span>WEIGHT (KG)</span>
          <strong>{reading == null ? '—' : Number(reading).toFixed(3)}</strong>
          <button type="button" onClick={connect} disabled={busy}>
            <RefreshCw size={15} />{busy ? 'Reading scale…' : error ? 'Retry Connection' : 'Read scale'}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <BillingField label="Or Enter Weight Manually" icon={Scale}>
          <input type="number" min="0.001" step="0.001" placeholder="0.000" inputMode="decimal"
            value={weight} disabled={busy} onChange={e => setWeight(e.target.value)} />
        </BillingField>
        <div className="weight-summary"><span>Total Amount</span><b>{money(valid ? Number(weight) * item.salePrice : 0)}</b></div>
        <BillingActions close={close} label="Confirm" disabled={busy || !valid} />
      </form>
    </SaleDialog>
  )
}
