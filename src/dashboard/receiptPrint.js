import { sendPrinter } from './printer.js'
export function paymentCode(upi, name, number, total) {
  const id = String(upi || '').trim()
  if (
    !/^[\w.-]+@[\w.-]+$/.test(id) ||
    !name ||
    !(Number(total) > 0) ||
    !Number.isFinite(Number(total))
  )
    return ''
  const params = new URLSearchParams({
    pa: id,
    pn: name,
    am: Number(total).toFixed(2),
    cu: 'INR',
    tn: 'Bill ' + number,
  })
  return 'upi://pay?' + params.toString().replaceAll('+', '%20')
}
// Render the receipt at printer resolution so names in local scripts and QR codes survive ESC/POS.
export async function printRaster(node, width, send = sendPrinter) {
  await document.fonts.ready
  for (const image of node.querySelectorAll('img')) await image.decode()
  const dots = width === 58 ? 384 : 576
  const scale = dots / node.getBoundingClientRect().width
  const origin = node.getBoundingClientRect()
  const canvas = document.createElement('canvas')
  canvas.width = dots
  canvas.height = Math.ceil(origin.height * scale)
  if (!Number.isFinite(scale) || !canvas.height || canvas.height > 16000)
    throw Error('Use system printing for this receipt length.')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, dots, canvas.height)
  ctx.scale(scale, scale)
  ctx.fillStyle = 'black'
  ctx.textBaseline = 'top'
  for (const image of node.querySelectorAll('img')) {
    await image.decode()
    const r = image.getBoundingClientRect()
    ctx.drawImage(
      image,
      r.left - origin.left,
      r.top - origin.top,
      r.width,
      r.height
    )
  }
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (walker.nextNode()) {
    const n = walker.currentNode
    const style = getComputedStyle(n.parentElement)
    ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
    let start = 0,
      line = null
    function flush(end) {
      if (line)
        ctx.fillText(
          n.data.slice(start, end),
          line.left - origin.left,
          line.top - origin.top
        )
    }
    for (let i = 0; i < n.length; i++) {
      range.setStart(n, i)
      range.setEnd(n, i + 1)
      const r = range.getBoundingClientRect()
      if (!line || Math.abs(line.top - r.top) > 1) {
        flush(i)
        start = i
        line = r
      }
    }
    flush(n.length)
  }
  let pixels
  try {
    pixels = ctx.getImageData(0, 0, dots, canvas.height).data
  } catch {
    throw Error(
      'Use system printing for receipts with externally hosted images.'
    )
  }
  const bytes = []
  for (let y = 0; y < canvas.height; y += 96) {
    const h = Math.min(96, canvas.height - y)
    bytes.push(29, 118, 48, 0, dots / 8, 0, h, 0)
    for (let i = y * dots; i < (y + h) * dots; i += 8) {
      let b = 0
      for (let k = 0; k < 8; k++) if (pixels[(i + k) * 4] < 160) b |= 128 >> k
      bytes.push(b)
    }
  }
  await send(Uint8Array.from([...bytes, 10, 10, 10, 10]))
}
