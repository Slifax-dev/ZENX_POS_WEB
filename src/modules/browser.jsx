/* eslint react-refresh/only-export-components: off -- browser adapter exports platform APIs alongside components */
import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ScrollView, SafeAreaView } from 'react-native-web'
import { toast } from 'sonner'
import { getMethod, postMethod, downloadFile } from '../api/axiosInstance'
import BarcodeScanner from '../components/BarcodeScanner'
import { useAiEnabled } from './ai/api'
import { printHtml, exportToCSV, exportToPDF, download } from './exports'
import '@mdi/font/css/materialdesignicons.min.css'
export {
  SafeAreaView,
  ScrollView as KeyboardAwareScrollView,
  printHtml,
  exportToCSV,
  exportToPDF,
}
function validate(body) {
  if (body?.success === false)
    throw Object.assign(Error(body.message || 'Request failed'), {
      response: { data: body },
    })
  return body
}
const api = {
  getMethod: async (...args) => validate(await getMethod(...args)),
  postMethod: async (...args) => validate(await postMethod(...args)),
}
export const HelperModule = () => api
export const Navigation = createContext(null)
export const useNavigation = () => useContext(Navigation)
export const useRoute = () => useNavigation().route
export const useFocusEffect = useEffect
export const usePlanAccess = () => useNavigation().plan
export const useSafeAreaInsets = () => ({
  top: 0,
  left: 0,
  bottom: 0,
  right: 0,
})
export const Fonts = {
  FigtreeRegular: 'inherit',
  FigtreeMedium: 'inherit',
  FigtreeSemiBold: 'system-ui',
  FigtreeBold: 'system-ui',
}
export const responsiveHeight = (n) => (innerHeight * n) / 100
export const rS = (n) => n,
  rV = rS,
  rMS = rS,
  responsiveWidth = (n) => (Math.min(1100, innerWidth) * n) / 100,
  widthPercentageToDP = responsiveWidth,
  heightPercentageToDP = (n) => (innerHeight * n) / 100,
  responsiveFontSize = (n) => n * 7
export const Toast = {
  show: ({ type, text1, text2 }) =>
    (toast[type] || toast)([text1, text2].filter(Boolean).join(' · ')),
}
export function Icon({ name, size = 20, color }) {
  return (
    <span
      aria-label={name}
      className={'mdi mdi-' + name}
      style={{ color, fontSize: size, lineHeight: 1 }}
    />
  )
}
export function CustomHeader({ title }) {
  return title ? <strong style={{ padding: 10 }}>{title}</strong> : null
}
export function Dropdown({
  data = [],
  value,
  valueField = 'value',
  labelField = 'label',
  onChange,
  disable,
  placeholder,
  style,
  search,
  onFocus,
  onBlur,
  onChangeText,
}) {
  const [q, set] = useState('')
  const items = data.filter(
    (x) =>
      !q ||
      String(x[labelField]).toLowerCase().includes(q.toLowerCase()) ||
      String(x[valueField]) === String(value)
  )
  const width = [style].flat().find((x) => x?.width)?.width
  return (
    <div
      style={{
        minWidth: 80,
        flex: width ? undefined : 1,
        width,
        maxWidth: '100%',
      }}
    >
      {search && (
        <input
          type="search"
          disabled={disable}
          placeholder="Search"
          className="retail-input w-full"
          value={q}
          onChange={(e) => {
            set(e.target.value)
            onChangeText?.(e.target.value)
          }}
        />
      )}
      <select
        aria-label={placeholder}
        disabled={disable}
        onFocus={onFocus}
        onBlur={onBlur}
        className="retail-input w-full"
        style={{
          background: 'var(--dropdown-bg)',
          color: 'var(--text-color)',
          minHeight: 36,
        }}
        value={value ?? ''}
        onChange={(e) => {
          const item = items.find(
            (x) => String(x[valueField] ?? '') === e.target.value
          )
          if (item) onChange(item)
          set('')
        }}
      >
        {!items.some((x) => !String(x[valueField] ?? '')) && (
          <option disabled value="">
            {placeholder || 'Select'}
          </option>
        )}
        {items.map((x, i) => (
          <option key={i} value={x[valueField] ?? ''}>
            {x[labelField]}
          </option>
        ))}
      </select>
    </div>
  )
}
function day(d) {
  return d instanceof Date && !isNaN(d)
    ? new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
    : ''
}
function Dialog({ children, close }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      className="module-dialog"
      onCancel={close}
      style={{
        margin: 'auto',
        padding: 24,
        borderRadius: 16,
        background: 'var(--dropdown-bg)',
        color: 'var(--text-color)',
        width: 'min(520px,94vw)',
      }}
    >
      <div className="grid gap-4">
        {children}
        <button type="button" className="retail-button" onClick={close}>
          Close
        </button>
      </div>
    </dialog>,
    document.body
  )
}
export function DateTimePicker({ value, onChange, minimumDate, maximumDate }) {
  const [v, set] = useState(day(value))
  return (
    <Dialog close={() => onChange({ type: 'dismissed' })}>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          onChange({ type: 'set' }, new Date(v + 'T00:00:00'))
        }}
      >
        <input
          autoFocus
          required
          type="date"
          className="retail-input"
          min={day(minimumDate)}
          max={day(maximumDate)}
          value={v}
          onChange={(e) => set(e.target.value)}
        />
        <button className="retail-primary">Apply date</button>
      </form>
    </Dialog>
  )
}
export function InlineDateField({ value, onChange, placeholder = 'Select date', style, disabled = false, maximumDate, required = false, openOnClick = false }) {
  const isoValue = value ? (() => {
    const parts = String(value).split('-')
    if (parts.length !== 3) return ''
    return parts[0].length === 4 ? String(value) : `${parts[2]}-${parts[1]}-${parts[0]}`
  })() : ''
  return (
    <input
      aria-label={placeholder}
      type="date"
      value={isoValue}
      disabled={disabled}
      required={required}
      max={maximumDate ? day(maximumDate) : undefined}
      onClick={openOnClick ? event => {
        const input = event.currentTarget
        try {
          input.showPicker?.()
        } catch (error) {
          // Embedded pages and synthetic clicks may only use the native indicator.
          if (!['NotAllowedError', 'SecurityError'].includes(error.name)) throw error
        }
      } : undefined}
      onChange={(event) => {
        const selected = event.target.value
        if ((required && !selected) || event.target.validity.rangeOverflow) return
        if (selected) {
          const [year, month, day] = selected.split('-')
          onChange(`${day}-${month}-${year}`)
        } else onChange('')
      }}
      style={{
        boxSizing: 'border-box', width: '100%', minWidth: 0, height: 40,
        padding: '0 12px', border: '1px solid var(--border-color)', borderRadius: 8,
        background: 'var(--module-field)', color: 'var(--text-color)', font: 'inherit',
        outline: 'none', ...style,
      }}
    />
  )
}
export function BarcodeScannerModal({ visible, onClose, onScanned }) {
  return visible ? <BarcodeScanner close={onClose} onRead={onScanned} /> : null
}
export function SuccessModal({
  visible,
  message,
  numberLabel,
  numberValue,
  onClose,
  onViewNote,
}) {
  return visible ? (
    <Dialog close={onClose}>
      <strong>{message}</strong>
      {numberLabel} {numberValue}
      <button className="retail-primary" onClick={onViewNote}>
        View note
      </button>
    </Dialog>
  ) : null
}
export function CustomToast({ visible, title, message, onHide, type }) {
  useEffect(() => {
    if (visible) {
      Toast.show({ type, text1: title, text2: message })
      onHide()
    }
  }, [visible, title, message, onHide, type])
  return null
}
export function MasterExportButton({ data, title }) {
  return (
    <button
      className="retail-button"
      onClick={() => exportToCSV(data, null, title)}
    >
      Export CSV
    </button>
  )
}
export const RNPrint = { print: ({ html }) => printHtml(html) }
export const SESSION_TIMEOUT_STORAGE_KEY = 'sessionTimeoutMinutes',
  SESSION_TIMEOUT_UPDATED_EVENT = 'sessionTimeoutMinutesUpdated'
export const AsyncStorage = {
  getItem: async (k) => localStorage.getItem(k),
  setItem: async (k, v) => localStorage.setItem(k, v),
  multiRemove: async (keys) => keys.forEach((k) => localStorage.removeItem(k)),
}
let listener
export const KeyEvent = {
  onKeyDownListener(fn) {
    listener = (e) => {
      const keyCode = { ArrowDown: 20, ArrowUp: 19, Enter: 66 }[e.key]
      if (keyCode) {
        e.preventDefault()
        fn({ keyCode })
      }
    }
    document.addEventListener('keydown', listener)
  },
  removeKeyDownListener() {
    document.removeEventListener('keydown', listener)
  },
}
export function chooseFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => resolve(input.files[0])
    input.oncancel = () => resolve(null)
    input.click()
  })
}
export async function downloadTemplateFile(url, name) {
  download(await downloadFile(url), name)
}
export async function launchImageLibrary(_, done) {
  const file = await chooseFile('image/*')
  done(
    file
      ? {
          assets: [
            {
              uri: URL.createObjectURL(file),
              fileName: file.name,
              type: file.type,
              file,
            },
          ],
        }
      : { didCancel: true }
  )
}
export function SubscriptionRenewalModal({ visible, onClose }) {
  const nav = useNavigation()
  return visible ? (
    <Dialog close={onClose}>
      <button
        className="retail-primary"
        onClick={() => {
          onClose()
          nav.open('Renew subscription')
        }}
      >
        Renew subscription
      </button>
    </Dialog>
  ) : null
}
export function AiButton({ onRun }) {
  const enabled = useAiEnabled()
  return enabled && onRun ? (
    <button className="retail-button" onClick={onRun}>
      AI forecast
    </button>
  ) : null
}

export function CashfreeCheckoutModal({
  checkout,
  title,
  verify,
  onPaid,
  onClose,
}) {
  const [busy, set] = useState(false)
  if (!checkout) return null
  async function pay(start) {
    set(true)
    try {
      if (start) {
        if (!window.Cashfree)
          await new Promise((ok, fail) => {
            const s = document.createElement('script')
            s.src = 'https://sdk.cashfree.com/js/v3/cashfree.js'
            s.onload = ok
            s.onerror = () => fail(Error('Cannot load Cashfree'))
            document.head.append(s)
          })
        const response = await window
          .Cashfree({
            mode:
              checkout.environment === 'production' ? 'production' : 'sandbox',
          })
          .checkout({
            paymentSessionId: checkout.paymentSessionId,
            redirectTarget: '_modal',
          })
        if (response?.error) throw Error(response.error.message)
      }
      const result = await verify(checkout.orderId)
      if (result?.paid) await onPaid(result)
      else toast.info('Payment pending. Verify again after payment.')
    } catch (e) {
      toast.error(e.message)
    } finally {
      set(false)
    }
  }
  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1001,
        background: '#0007',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div className="module-dialog checkout-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <strong>{title}</strong>
        <button
          className="retail-primary"
          disabled={busy}
          onClick={() => pay(true)}
        >
          Pay with Cashfree
        </button>
        <button disabled={busy} onClick={() => pay(false)}>
          Verify payment
        </button>
        <button disabled={busy} onClick={onClose}>
          Close
        </button>
      </div>
    </div>,
    document.body
  )
}
