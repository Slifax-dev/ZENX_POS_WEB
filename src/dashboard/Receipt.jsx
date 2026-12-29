import { Printer } from 'lucide-react'
import { useRef, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSelector } from 'react-redux'
import { resolveBillFormat } from '../modules/data/receiptSamples'
import { paymentCode, printImage, printRaster } from './receiptPrint'
import {
  pairPrinter,
  printerName,
  restorePrinter,
  savedPrinter,
  selectSystemPrint,
  autoPrintOn,
  setAutoPrint,
} from './printer'
import { toast } from 'sonner'
import { useAction } from './operations'
import WhatsAppBillButton from './WhatsAppBillButton'
import AppReceipt from '../modules/components/ReceptScreens/Receipt'
import A5Invoice from '../modules/components/A5Invoice'
import { toAppBill } from './billData'
import './receipt.css'
const BILL_PX = 576
// The app size looks small on paper, so printed bills use larger text.
const PRINT_TEXT = 1.2
const CSS_PX_PER_MM = 96 / 25.4
function Code({ value }) {
  const [qr, set] = useState('')
  useEffect(() => {
    let live = true
    import('@zxing/browser')
      .then(({ BrowserQRCodeSvgWriter }) => {
        const svg = new BrowserQRCodeSvgWriter().write(value, 200, 200)
        if (live)
          set(
            'data:image/svg+xml;charset=utf-8,' +
              encodeURIComponent(new XMLSerializer().serializeToString(svg))
          )
      })
      .catch(() => {
        if (live) set('error')
      })
    return () => {
      live = false
    }
  }, [value])
  if (!qr || qr === 'error')
    return <p role="status">{qr ? 'Unable to render QR' : 'Preparing QR…'}</p>
  return <img className="bill-qr" src={qr} alt="UPI payment QR" />
}
export function Receipt({ data, number, date, label, config, children, autoPrint }) {
  const ref = useRef(null)
  const { run, busy } = useAction()
  const user = useSelector((s) => s.auth.user)
  const { businessDetails, billDetails: d, customerDetails: c } = data
  const b = { ...config?.profile, ...businessDetails }
  const settings = { ...data.billSettings, ...config?.settings }
  const format = resolveBillFormat(
    String(settings.billFormatNumber || '').trim()
  )
  const thermal = format.layout === '3inch'
  const width = Number(config?.hardware?.paperWidth) === 58 ? 58 : 80
  const name =
    businessDetails?.name || b.businessName || user?.businessName || b.name
  const original = !label && format.copyType === 'ORIGINAL'
  const showQr =
    original && (Number(settings.qrCodeInBill) === 1 || format.showQr)
  const qr =
    showQr &&
    paymentCode(b.upiId || config?.profile?.upiId, name, number, d.netAmount)
  const logo =
    Number(settings.companyLogoOnBills) === 1 &&
    (b.logo || config?.profile?.logo || user?.logo)
  const [choosePrinter, setChoosePrinter] = useState(false)
  const [printer, setPrinter] = useState(printerName)
  const [system, setSystem] = useState(() => ['system', 'usb'].includes(savedPrinter()?.kind))
  const [auto, setAuto] = useState(autoPrintOn)
  const autoStarted = useRef(false)
  async function print(direct) {
    await document.fonts.ready
    const page = document.querySelector('.zen-paper')
    const target = direct || thermal ? ref.current : page
    for (let i = 0; qr && i < 30 && !target.querySelector('.bill-qr'); i++)
      await new Promise((done) => setTimeout(done, 100))
    if (qr && !target.querySelector('.bill-qr'))
      throw Error('QR is not ready. Please retry.')
    await Promise.all(
      [...target.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))
    )
    if (direct) await printRaster(target.querySelector('.zen-receipt'), width)
    else if (thermal)
      // A bill that cannot be drawn (e.g. a logo from another site) prints as a page.
      await printImage(target.querySelector('.zen-receipt'), page, width).catch(() => window.print())
    else window.print()
  }
  async function printDirect(kind) {
    setPrinter(await pairPrinter(kind, Number(config?.hardware?.printerBaudRate) || 9600))
    setSystem(false)
    setChoosePrinter(false)
    await print(true)
  }
  // Windows owns a USB receipt printer, so only a serial one is written to directly.
  const serial = () => savedPrinter()?.kind === 'serial'
  // Once per saved bill: print without a click when this computer has it switched on.
  useEffect(() => {
    restorePrinter().then(setPrinter)
    if (!autoPrint || autoStarted.current || !autoPrintOn()) return
    autoStarted.current = true
    run(async () => {
      try {
        // Let the receipt dialog open so the bill has its printed size.
        await new Promise((done) => setTimeout(done, 100))
        await print(serial())
      } catch (e) {
        toast.warning('Bill saved, but not printed. ' + e.message)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const bill = toAppBill({
    data,
    format,
    number,
    date,
    label: label || '',
    business: { ...b, name, logo: logo || '' },
    settings,
  })
  const paperMm = thermal ? width - 8 : format.layout === 'A5' ? 130 : 190
  const paper = (zoom, printMode = true) => (
    <article
      className="zen-receipt"
      data-thermal={thermal || undefined} data-layout={format.layout}
      data-variant={format.variant || format.type}
      style={{ width: BILL_PX, maxWidth: printMode ? undefined : '100%', zoom }}
    >
      {format.component === 'A5Invoice' ? (
        <A5Invoice type={format.type} bill={bill} printerWidth={printMode ? BILL_PX : BILL_PX - 16} printMode={printMode} />
      ) : (
        <AppReceipt bill={bill} printerWidth={printMode ? BILL_PX : null} printMode={printMode} textScale={PRINT_TEXT} />
      )}
      {qr && (
        <footer>
          <Code value={qr} />
          UPI · {b.upiId || config?.profile?.upiId}
        </footer>
      )}
    </article>
  )
  return (
    <>
      <style>
        {'@media print{@page{size:' +
          (thermal ? 'auto' : format.layout) +
          ';margin:' +
          (thermal ? '3mm' : '8mm') +
          '}}'}
      </style>
      <div className="overflow-auto receipt-preview flex-1 min-h-[220px] bg-(--module-selected) p-2 rounded-lg">{paper(1, false)}</div>
      {createPortal(
        <>
          <div className="zen-paper" aria-hidden="true">
            {paper((paperMm * CSS_PX_PER_MM) / BILL_PX)}
          </div>
          {/* Full size copy off screen: this is what a direct print captures. */}
          <div className="zen-raster" aria-hidden="true" ref={ref}>{paper(1)}</div>
        </>,
        document.body
      )}
      {showQr && !qr && (
        <p role="status">
          Check UPI ID and business name in Business Profile to enable payment
          QR.
        </p>
      )}
      {label !== 'Cancellation preview' && (
        <div className="dialog-footer receipt-actions flex items-center justify-end mt-2 w-full gap-1.5 [&_button]:flex-1 [&_button]:min-w-0 flex-wrap [&_button]:flex [&_button]:justify-center [&_button]:items-center [&_button]:gap-1.5 [&_button]:basis-[120px]">
          {children}
          {(!label || label === 'DUPLICATE') &&
            [1, 2].includes(Number(d.billMode ?? 1)) && (
              <WhatsAppBillButton
                billNo={number}
                billDate={date}
                customerPhone={c?.mobile}
              />
            )}
          {choosePrinter ? (
            <>
              <button disabled={busy} onClick={() => run(() => printDirect('serial'))}>
                Select Bluetooth printer
              </button>
              <button disabled={busy} onClick={() => { selectSystemPrint(); setSystem(true); setPrinter(''); setChoosePrinter(false); run(() => print(false)) }}>
                Use system print
              </button>
            </>
          ) : (
          <button className="primary" disabled={busy} onClick={() => {
            if (autoPrint) run(() => print(serial()))
            else if (thermal && !system && !printerName()) setChoosePrinter(true)
            else run(() => print(!system && (thermal || !!printerName())))
          }}>
            <Printer size={16} />
            {busy ? 'Printing...' : !label ? 'Print Bill' : label === 'REFUND' ? 'Print refund' : 'Print receipt'}
          </button>
          )}
          {!choosePrinter && (autoPrint || (thermal && (printer || system))) && (
            <button disabled={busy} onClick={() => setChoosePrinter(true)}>
              Change printer
            </button>
          )}
          <label className="flex basis-full items-center justify-center gap-2 text-[13px]" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <input
              type="checkbox"
              style={{ width: 16, height: 16, minHeight: 0, padding: 0, margin: 0, flex: 'none' }}
              checked={auto}
              onChange={(e) => {
                setAutoPrint(e.target.checked)
                setAuto(e.target.checked)
              }}
            />
            Print automatically after each bill
            <span className="text-(--muted-color)">· {autoPrint ? (serial() ? printer || 'Serial printer' : 'System print') : system || !thermal ? printer && !system ? printer : 'System print' : printer || 'No printer selected'}</span>
          </label>
        </div>
      )}
    </>
  )
}
