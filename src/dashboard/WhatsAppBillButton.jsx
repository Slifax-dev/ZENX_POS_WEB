import { useEffect, useState } from 'react'
import { Check, MessageCircle } from 'lucide-react'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { getMethod, postMethod } from '../api/axiosInstance'
import { businessDateText } from '../utils/serverClock'

// Sends a saved bill to the customer on WhatsApp (same as the mobile app). Shown only when
// ZenxPOS has turned WhatsApp on for the store and the bill message is set up. The server
// builds the message from the saved bill.
let cached = { token: null, at: 0, on: false }
const CACHE_MS = 2 * 60_000

// The bill's business day: DD-MM-YYYY on the store's calendar.
const billDay = (value) =>
  String(value || '').match(/^(\d{2}-\d{2}-\d{4})/)?.[1] ||
  businessDateText(value)
const tenDigits = (value) => {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  else if (digits.length === 11 && digits.startsWith('0'))
    digits = digits.slice(1)
  return /^[6-9]\d{9}$/.test(digits) ? digits : ''
}

export default function WhatsAppBillButton({ billNo, billDate, customerPhone }) {
  const token = useSelector((s) => s.auth.token)
  const fresh = () => cached.token === token && Date.now() - cached.at < CACHE_MS
  const [enabled, setEnabled] = useState(() => fresh() && cached.on)
  const [open, setOpen] = useState(false)
  const [mobile, setMobile] = useState('')
  const [sending, setSending] = useState(false)
  const bill = billNo + '|' + billDate
  const [sentBill, setSentBill] = useState('')
  const sent = sentBill === bill

  useEffect(() => {
    if (cached.token === token && Date.now() - cached.at < CACHE_MS) return
    let live = true
    getMethod(api.zenxposWhatsAppOverview)
      .then((response) => {
        cached = {
          token,
          at: Date.now(),
          on: Boolean(response?.data?.billMessages),
        }
        if (live) setEnabled(cached.on)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [token])

  const day = billDay(billDate)
  if (!enabled || !billNo || !day) return null

  async function send(event) {
    event.preventDefault()
    if (sending) return
    const number = tenDigits(mobile)
    if (!number) return toast.error('Enter a 10-digit mobile number')
    setSending(true)
    try {
      const response = await postMethod(api.zenxposWhatsAppBill, {
        billNumber: Number(billNo),
        billDate: day,
        mobile: number,
      })
      if (response?.success === false) throw Error(response.message)
      const data = response?.data || {}
      setSentBill(bill)
      setOpen(false)
      toast.success('Bill sent on WhatsApp to ' + (data.mobile || number), {
        description: data.free
          ? `Free message · ${data.freeRemaining ?? 0} free left this month`
          : `₹${Number(data.amount || 0).toFixed(2)} from the WhatsApp wallet`,
      })
    } catch (error) {
      toast.error('Bill not sent on WhatsApp', {
        description:
          error.response?.data?.errors ||
          error.message ||
          'Check your connection and try again.',
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMobile(tenDigits(customerPhone))
          setOpen(true)
        }}
      >
        {sent ? <Check size={16} /> : <MessageCircle size={16} />}
        {sent ? 'Sent on WhatsApp' : 'Send on WhatsApp'}
      </button>
      {open && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal()
          }}
          onCancel={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (!sending) setOpen(false)
          }}
          onKeyDown={(e) => e.stopPropagation()}
          className="m-auto w-[min(92vw,420px)] rounded-2xl p-6 retail-dialog shadow-xl backdrop:bg-slate-950/45"
        >
          <form onSubmit={send} className="space-y-3 text-sm">
            <h2 className="text-lg font-bold">Send bill #{billNo} on WhatsApp</h2>
            <p className="opacity-75">
              The customer gets the bill number, date and amount.
            </p>
            <label className="block font-medium">
              Customer mobile
              <input
                className="mt-1 w-full rounded-lg border border-[var(--border-color)] bg-[var(--input-bg)] p-3"
                type="tel"
                maxLength={14}
                autoFocus
                placeholder="10-digit mobile number"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="rounded-xl border border-[var(--border-color)] p-3"
                disabled={sending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button className="primary" disabled={sending}>
                {sending ? 'Sending…' : 'Send'}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  )
}
