// Only an explicitly selected device is used. Forget it on reload or disconnect.
let selected = null
let sending = false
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
    selected = { device, name: device.productName || 'USB printer' }
  } else {
    if (!navigator.serial)
      throw Error('Serial printing requires a secure Chromium browser.')
    const port = await navigator.serial.requestPort()
    const info = port.getInfo()
    selected = {
      port,
      baudRate: Number(baudRate),
      name:
        'Serial printer ' +
        (info.usbProductId?.toString(16) || '') +
        ' · ' +
        baudRate +
        ' baud',
    }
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
export async function sendPrinter(bytes) {
  if (!selected)
    throw Error('Select the receipt printer in Hardware Settings first.')
  if (sending) throw Error('Printer busy')
  sending = true
  const { port, device, baudRate } = selected
  try {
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
  } finally {
    sending = false
  }
}
export async function openAfterSale(settings) {
  if (
    Number(settings?.cashDrawer) === 1 &&
    Number(settings.openDrawerAfterSale) === 1
  )
    await sendPrinter(drawerPulse(settings.cashDrawerPin))
}
