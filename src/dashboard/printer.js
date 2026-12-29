// Only a device the user picked is used. The choice is kept for this computer,
// so a reload or a new login does not ask again.
let selected = null
let queue = Promise.resolve()
const CHOICE = 'receiptPrinter'
const AUTO = 'receiptAutoPrint'
function read(key) {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function write(key, value) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value))
  } catch {
    // Storage blocked: the choice lasts until reload.
  }
}
export const savedPrinter = () => read(CHOICE)
export const autoPrintOn = () => read(AUTO) === true
export const setAutoPrint = (on) => write(AUTO, Boolean(on))
export function selectSystemPrint() {
  selected = null
  write(CHOICE, { kind: 'system' })
}
export function forgetPrinter() {
  selected = null
  write(CHOICE, null)
}
const usbSelection = (device) => ({ device, name: device.productName || 'USB printer' })
const serialSelection = (port, baudRate) => ({
  port,
  baudRate: Number(baudRate),
  name:
    'Serial printer ' +
    (port.getInfo().usbProductId?.toString(16) || '') +
    ' · ' +
    baudRate +
    ' baud',
})
// Reconnect the remembered device, only when the browser still allows exactly that one.
export async function restorePrinter() {
  const saved = savedPrinter()
  if (selected || !saved) return printerName()
  try {
    if (saved.kind === 'usb') {
      const found = ((await navigator.usb?.getDevices()) || []).filter(
        (d) =>
          d.vendorId === saved.vendorId &&
          d.productId === saved.productId &&
          d.serialNumber === saved.serialNumber
      )
      if (found.length === 1) selected = usbSelection(found[0])
    } else if (saved.kind === 'serial') {
      const found = ((await navigator.serial?.getPorts()) || []).filter((p) => {
        const info = p.getInfo()
        return info.usbVendorId === saved.vendorId && info.usbProductId === saved.productId
      })
      if (found.length === 1) selected = serialSelection(found[0], saved.baudRate)
    }
  } catch {
    // Device access is unavailable; the user can select the printer again.
  }
  return printerName()
}
export function printerName() {
  return selected?.name || ''
}
export function disconnectPrinter() {
  selected = null
}
export async function pairPrinter(kind, baudRate) {
  if (kind === 'usb') {
    if (!navigator.usb)
      throw Error(
        'WebUSB unavailable. Use a secure Chromium browser or system printing.'
      )
    const device = await navigator.usb.requestDevice({
      filters: [{ classCode: 7 }],
    })
    selected = usbSelection(device)
    const { vendorId, productId, serialNumber } = device
    write(CHOICE, { kind: 'usb', vendorId, productId, serialNumber })
  } else {
    if (!navigator.serial)
      throw Error('Serial printing requires a secure Chromium browser.')
    const port = await navigator.serial.requestPort()
    selected = serialSelection(port, baudRate)
    const { usbVendorId: vendorId, usbProductId: productId } = port.getInfo()
    write(CHOICE, { kind: 'serial', vendorId, productId, baudRate: Number(baudRate) })
  }
  return printerName()
}
export function drawerPulse(pin) {
  return Uint8Array.of(27, 112, Number(pin) === 1 ? 1 : 0, 50, 200)
}
export function printable(text) {
  // Reject control characters from bill data, including embedded ESC/POS commands.
  return new TextEncoder().encode(String(text).replace(/[^\x20-\x7e\n]/g, '?'))
}
// One job at a time: the drawer pulse and the receipt can be requested together.
export function sendPrinter(bytes) {
  const job = queue.then(() => transfer(bytes))
  queue = job.catch(() => {})
  return job
}
async function transfer(bytes) {
  await restorePrinter()
  if (!selected)
    throw Error('Select the receipt printer in Hardware Settings first.')
  const { port, device, baudRate } = selected
  {
    if (port) {
      await port.open({ baudRate })
      try {
        const writer = port.writable.getWriter()
        try {
          await writer.write(bytes)
        } finally {
          writer.releaseLock()
        }
      } finally {
        await port.close()
      }
    } else {
      await device.open()
      try {
        if (!device.configuration)
          await device.selectConfiguration(
            device.configurations[0].configurationValue
          )
        const intf = device.configuration.interfaces.find(
          (i) =>
            i.alternate.interfaceClass === 7 &&
            i.alternate.endpoints.some(
              (e) => e.direction === 'out' && e.type === 'bulk'
            )
        )
        if (!intf) throw Error('No USB printer output. Try system printing.')
        await device.claimInterface(intf.interfaceNumber)
        const ep = intf.alternate.endpoints.find(
          (e) => e.direction === 'out' && e.type === 'bulk'
        )
        const sent = await device.transferOut(ep.endpointNumber, bytes)
        if (sent.status !== 'ok' || sent.bytesWritten !== bytes.length)
          throw Error('Incomplete print. Check the printer before retrying.')
      } finally {
        await device.close()
      }
    }
  }
}
export async function openAfterSale(settings) {
  if (
    Number(settings?.cashDrawer) === 1 &&
    Number(settings.openDrawerAfterSale) === 1
  )
    await sendPrinter(drawerPulse(settings.cashDrawerPin))
}
