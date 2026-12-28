import { Printer } from 'lucide-react'
import { cloneElement, useRef, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSelector } from 'react-redux'
import { resolveBillFormat } from '../modules/data/receiptSamples'
import { paymentCode, printRaster } from './receiptPrint'
import { pairPrinter, printerName } from './printer'
import { money, useAction } from './operations'
import WhatsAppBillButton from './WhatsAppBillButton'
import './receipt.css'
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
export function Receipt({ data, number, date, label, config, children, summary }) {
  const ref = useRef(null)
  const { run, busy } = useAction()
  const user = useSelector((s) => s.auth.user)
  const { businessDetails, billDetails: d, customerDetails: c } = data
  const b = { ...config?.profile, ...businessDetails }
  const settings = { ...data.billSettings, ...config?.settings }
  const format = resolveBillFormat(
    String(settings.billFormatNumber || '').trim()
  )
  const thermal = format.layout === '3inch',
    textile = ['clothes', 'textile'].includes(format.type)
  const width = Number(config?.hardware?.paperWidth) === 58 ? 58 : 80
  const showTax = format.gstMode !== 'none'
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
  const [logoFailed, failed] = useState(false)
  const [choosePrinter, setChoosePrinter] = useState(false)
  async function print(direct) {
    await document.fonts.ready
    const target = direct ? ref.current : document.querySelector('.zen-paper')
    if (qr && !target.querySelector('.bill-qr'))
      throw Error('QR is not ready. Please retry.')
    await Promise.all(
      [...target.querySelectorAll('img')].map((i) => i.decode())
    )
    if (direct) await printRaster(target, width)
    else window.print()
  }
  async function printDirect(kind) {
    await pairPrinter(kind, Number(config?.hardware?.printerBaudRate) || 9600)
    setChoosePrinter(false)
    await print(true)
  }
  const content = (
    <article
      ref={ref}
      className="zen-receipt"
      data-thermal={thermal || undefined} data-layout={format.layout}
      data-variant={format.variant || format.type}
      style={{
        width: thermal
          ? width - 8 + 'mm'
          : format.layout === 'A5'
          ? '130mm'
          : '190mm',
      }}
    >
      <header>
        {logo && !logoFailed && (
          <img
            className="bill-logo"
            src={logo}
            alt=""
            onError={() => failed(true)}
          />
        )}
        <strong>{name}</strong>
        <div>
          {b.address} {b.mobile}
        </div>
        {b.gstNo && <div>GSTIN {b.gstNo}</div>}
        <div>
          {settings.billCaption} {label || format.copyType}
        </div>
      </header>
      <p>
        Bill #{settings.billPrefix}
        {number} · {date}
      </p>
      {c && (
        <p>
          {c.customerName} {c.mobile} {c.gst}
        </p>
      )}
      {d.userName && (
        <p>
          Cashier {d.userName} {d.salesmanName}
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Product</th>
            {textile && (
              <>
                <th>Size</th>
                <th>Colour</th>
              </>
            )}
            <th>Qty</th>
            <th>Rate</th>
            {!thermal && <th>Discount</th>}
            {format.gstMode === 'itemBreakup' && <th>GST</th>}
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {(data.items || []).map((i, index) => {
            const rate = Number(i.priceOverride) || Number(i.salePrice || 0)
            return (
              <tr key={index}>
                <td>
                  {i.productFullName || i.productShortName} {i.packSize}{' '}
                  {thermal && Number(i.discountAmount) > 0
                    ? ' Disc ' + i.discountAmount
                    : ''}
                  {format.variant === 'retailGst' && i.gstPercentage
                    ? ' GST ' + i.gstPercentage + '%'
                    : ''}
                </td>
                {textile && (
                  <>
                    <td>{i.sizeName || i.size}</td>
                    <td>{i.colourName || i.colour || i.color}</td>
                  </>
                )}
                <td>{i.qty}</td>
                <td>{rate.toFixed(2)}</td>
                {!thermal && <td>{i.discountAmount || 0}</td>}
                {format.gstMode === 'itemBreakup' && (
                  <td>
                    {i.gstPercentage}% {money(i.gstAmount)}
                  </td>
                )}
                <td>
                  {(rate * i.qty - Number(i.discountAmount || 0)).toFixed(2)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div>
        Subtotal {money(d.subTotal)} · Discount {money(d.discountAmount)}
      </div>
      {showTax && <div>GST {money(d.gstAmount)}</div>}
      {format.gstMode === 'summary' &&
        (data.taxBreakup || []).map((t, i) => (
          <div key={i}>
            GST {t.taxPercentage}% on {money(t.taxableAmount)} ·{' '}
            {money(t.gstAmount)}
          </div>
        ))}
      <div>
        Charges {money(d.otherCharges)} · Round off {money(d.roundOff)}
      </div>
      <strong>Total {money(d.netAmount)}</strong>
      {(data.payments || []).map((p, i) => (
        <div key={i}>
          {Number(p.tenderedChange) === 2 ? 'Change' : p.paymentMode}{' '}
          {money(p.amount)}
          {Number(p.cashChange) > 0 ? ' · Change ' + money(p.cashChange) : ''}
        </div>
      ))}
      {qr && (
        <footer>
          <Code value={qr} />
          UPI · {b.upiId || config?.profile?.upiId}
        </footer>
      )}
      <footer>
        {(Array.isArray(settings.descriptions)
          ? settings.descriptions
          : []
        ).map((v, i) => (
          <div key={i}>{typeof v === 'string' ? v : v?.description}</div>
        ))}
      </footer>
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
      <div className="overflow-auto receipt-preview min-h-0 bg-(--module-selected) p-1.5 rounded-lg">{content}</div>
      {createPortal(
        <div className="zen-paper" aria-hidden="true">
          {cloneElement(content, { ref: null })}
        </div>,
        document.body
      )}
      {showQr && !qr && (
        <p role="status">
          Check UPI ID and business name in Business Profile to enable payment
          QR.
        </p>
      )}
      {logoFailed && <p role="status">Company logo could not load.</p>}
      {summary}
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
              <button disabled={busy} onClick={() => run(() => printDirect('usb'))}>
                Select USB printer
              </button>
              <button disabled={busy} onClick={() => run(() => printDirect('serial'))}>
                Select serial printer
              </button>
              <button disabled={busy} onClick={() => { setChoosePrinter(false); run(() => print(false)) }}>
                Use system print
              </button>
            </>
          ) : (
          <button className="primary" disabled={busy} onClick={() => {
            if (thermal && !printerName()) setChoosePrinter(true)
            else run(() => print(thermal))
          }}>
            <Printer size={16} />
            {busy ? 'Printing...' : !label ? 'Print Bill' : label === 'REFUND' ? 'Print refund' : 'Print receipt'}
          </button>
          )}
          {thermal && printerName() && (
            <button disabled={busy} onClick={() => run(() => print(true))}>
              Print to {printerName()}
            </button>
          )}
        </div>
      )}
    </>
  )
}
