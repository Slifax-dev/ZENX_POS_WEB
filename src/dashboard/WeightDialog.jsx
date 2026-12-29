import { useEffect, useRef, useState } from 'react'
import { Scale, RefreshCw } from 'lucide-react'
import { SaleDialog } from './SaleDialog'
import { BillingField, BillingActions } from './BillingFields'
import { readScale, rememberedScale } from './scale'
import { money, result } from './operations'
import { getMethod } from '../api/axiosInstance'
import api from '../api/apiServices'

export function WeightDialog({ item, settings, close, save }) {
  const [weight, setWeight] = useState('')
  const [reading, setReading] = useState(null)
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState(false)
  // A typed weight is kept; the scale stops filling the box.
  const typed = useRef(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  // With a scale already picked, read it as soon as the window opens.
  useEffect(() => {
    let closed = false
    const timer = setTimeout(async () => {
      if ((await rememberedScale()) && !closed) connect()
    })
    return () => {
      closed = true
      clearTimeout(timer)
      request.current?.abort()
    }
    // Once per window.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  async function connect(choose) {
    const controller = new AbortController()
    request.current = controller
    setError('')
    setReading(null)
    setBusy(true)
    typed.current = false
    try {
      await readScale(
        // Already loaded by the billing screen: no wait before the port opens.
        () => settings || result(getMethod(api.zenxposGetHardwareSettings)),
        { signal: controller.signal, choose, onWeight: (kg) => {
          if (controller.signal.aborted) return
          setReading(kg)
          setLive(true)
          setBusy(false)
          if (!typed.current) setWeight(String(kg))
        } }
      )
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message)
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false)
        setLive(false)
      }
    }
  }
  const valid = Number(weight) > 0 && Number.isFinite(Number(weight))
  return (
    <SaleDialog title="Weight Item" icon={Scale} close={close}>
      <form className="billing-form" onSubmit={event => {
        event.preventDefault()
        if (!valid) return
        close()
        save(Number(weight))
      }}>
        <strong>{item.productFullName || item.productName}</strong>
        <div className="weight-summary"><span>Rate per kg</span><b>{money(item.salePrice)}</b></div>
        <div className="scale-display">
          <span>WEIGHT (KG)</span>
          <strong>{reading == null ? '—' : Number(reading).toFixed(3)}</strong>
          <button type="button" onClick={() => connect(!!error)} disabled={busy || live}>
            <RefreshCw size={15} />{busy ? 'Reading scale…' : live ? 'Live' : error ? 'Retry Connection' : 'Read scale'}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <BillingField label="Or Enter Weight Manually" icon={Scale}>
          <input type="number" min="0.001" step="0.001" placeholder="0.000" inputMode="decimal"
            value={weight} onChange={e => {
              typed.current = true
              setWeight(e.target.value)
            }} />
        </BillingField>
        <div className="weight-summary"><span>Total Amount</span><b>{money(valid ? Number(weight) * item.salePrice : 0)}</b></div>
        <BillingActions close={close} label="Confirm" disabled={!valid} />
      </form>
    </SaleDialog>
  )
}
