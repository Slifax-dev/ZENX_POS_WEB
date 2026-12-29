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
// Rules, dashed lines and filled bars of the bill formats.
function drawBoxes(ctx, node, origin) {
  for (const element of node.querySelectorAll('*')) {
    const style = getComputedStyle(element)
    if (style.visibility === 'hidden') continue
    const r = element.getBoundingClientRect()
    const x = r.left - origin.left, y = r.top - origin.top
    const visible = (color) => color !== 'transparent' && !/^rgba\(.*, 0\)$/.test(color)
    if (visible(style.backgroundColor)) {
      ctx.fillStyle = style.backgroundColor
      ctx.fillRect(x, y, r.width, r.height)
    }
    for (const side of ['Top', 'Bottom', 'Left', 'Right']) {
      const size = parseFloat(style['border' + side + 'Width'])
      if (!size || style['border' + side + 'Style'] === 'none' || !visible(style['border' + side + 'Color'])) continue
      const flat = side === 'Top' || side === 'Bottom'
      const thick = Math.max(1, size)
      const length = flat ? r.width : r.height
      const dash = style['border' + side + 'Style'] === 'solid' ? length : 4
      ctx.fillStyle = 'black'
      for (let at = 0; at < length; at += dash === length ? length : 7) {
        const part = Math.min(dash, length - at)
        if (flat) ctx.fillRect(x + at, side === 'Top' ? y : y + r.height - thick, part, thick)
        else ctx.fillRect(side === 'Left' ? x : x + r.width - thick, y + at, thick, part)
      }
    }
  }
}
// Render the receipt at printer resolution so names in local scripts and QR codes survive ESC/POS.
export async function printRaster(node, width, send = sendPrinter) {
  const { pixels, dots, canvas } = await drawBill(node, width)
  const bytes = []
  for (let y = 0; y < canvas.height; y += 96) {
    const h = Math.min(96, canvas.height - y)
    bytes.push(29, 118, 48, 0, dots / 8, 0, h, 0)
    for (let i = y * dots; i < (y + h) * dots; i += 8) {
      let b = 0
      for (let k = 0; k < 8; k++) if (isBlack(pixels, (i + k) * 4)) b |= 128 >> k
      bytes.push(b)
    }
  }
  // Feed past the blade and cut (GS V), as the app does after each bill.
  await send(Uint8Array.from([...bytes, 10, 10, 10, 29, 86, 66, 0]))
}
const isBlack = (pixels, p) =>
  pixels[p] * 0.3 + pixels[p + 1] * 0.59 + pixels[p + 2] * 0.11 < 160
// System printing of a thermal bill: print the same black and white picture a
// direct print sends, on one page as long as the bill, so both look alike.
export async function printImage(node, paper, width) {
  const { pixels, dots, canvas } = await drawBill(node, width)
  const ctx = canvas.getContext('2d')
  const picture = ctx.createImageData(dots, canvas.height)
  for (let p = 0; p < pixels.length; p += 4) {
    picture.data.fill(isBlack(pixels, p) ? 0 : 255, p, p + 3)
    picture.data[p + 3] = 255
  }
  ctx.putImageData(picture, 0, 0)
  const image = document.createElement('img')
  image.className = 'zen-print-image'
  image.src = canvas.toDataURL('image/png')
  // The printer head is 8 dots to a millimetre.
  image.style.width = dots / 8 + 'mm'
  const page = document.createElement('style')
  page.textContent =
    '@media print{@page{size:' + width + 'mm ' + Math.ceil(canvas.height / 8 + 8) + 'mm;margin:0}}'
  await image.decode()
  paper.append(image)
  document.body.append(page)
  const done = () => {
    image.remove()
    page.remove()
  }
  window.addEventListener('afterprint', done, { once: true })
  window.print()
}
// The bill drawn at printer resolution.
async function drawBill(node, width) {
  await document.fonts.ready
  for (const image of node.querySelectorAll('img')) await image.decode().catch(() => {})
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
  ctx.textBaseline = 'top'
  drawBoxes(ctx, node, origin)
  for (const image of node.querySelectorAll('img')) {
    if (!image.naturalWidth) continue
    // Keep the picture's own shape inside its box (as the screen shows it).
    const box = image.getBoundingClientRect()
    const fit = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight)
    const width = image.naturalWidth * fit, height = image.naturalHeight * fit
    const r = { width, height, left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2 }
    ctx.drawImage(
      image,
      r.left - origin.left,
      r.top - origin.top,
      r.width,
      r.height
    )
    // Paper has no colours: keep light logo colours by printing them black.
    try {
      const area = [r.left - origin.left, r.top - origin.top, r.width, r.height].map((v) => Math.round(v * scale))
      const part = ctx.getImageData(...area)
      for (let i = 0; i < part.data.length; i += 4) {
        const [red, green, blue] = part.data.subarray(i, i + 3)
        const shade = red * 0.3 + green * 0.59 + blue * 0.11 < 225 ? 0 : 255
        part.data.fill(shade, i, i + 3)
      }
      ctx.putImageData(part, area[0], area[1])
    } catch {
      // An externally hosted image is reported when the whole bill is read below.
    }
  }
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (walker.nextNode()) {
    const n = walker.currentNode
    const style = getComputedStyle(n.parentElement)
    ctx.fillStyle = style.color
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
  return { pixels, dots, canvas }
}
