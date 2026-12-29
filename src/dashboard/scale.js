export const parseScaleWeight = (text) => {
  const normalized = String(text ?? '').replace(/(\d),(?=\d)/g, '$1.')
  // Covers common output such as "ST,GS,+0.525kg", " 1250 g" and "WT: 2".
  const matches = [...normalized.matchAll(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g)]
  if (!matches.length) return null
  const match = matches[matches.length - 1]
  let value = Number(match[0])
  if (!Number.isFinite(value) || value < 0) return null
  const suffix = normalized
    .slice((match.index ?? 0) + match[0].length)
    .trim()
    .toLowerCase()
  if (/^(g|gm|gms|gram|grams)\b/.test(suffix)) value /= 1000
  return Math.round(value * 1000) / 1000
}

// The scale picked earlier on this computer. Kept by USB identity, because the
// browser also remembers printer ports.
const CHOICE = 'weighingScale'
const identity = (port) => {
  const { usbVendorId, usbProductId } = port.getInfo()
  return JSON.stringify([usbVendorId ?? null, usbProductId ?? null])
}
export async function rememberedScale() {
  const saved = globalThis.localStorage?.getItem(CHOICE)
  if (!saved) return null
  const found = ((await navigator.serial?.getPorts?.()) || []).filter(
    (port) => identity(port) === saved
  )
  return found.length === 1 ? found[0] : null
}

// choose: always show the browser's port list (to change the scale).
// onWeight: as on the app, keep reading until aborted and report every weight at once.
export async function readScale(settings, { onFrame, onWeight, signal, choose } = {}) {
  if (!navigator.serial)
    throw Error(
      'Use Chrome or Edge on HTTPS for serial scales, or enter the quantity manually'
    )
  const port =
    (!choose && (await rememberedScale())) || (await navigator.serial.requestPort())
  const s = await settings()
  if (signal?.aborted) return
  try {
    await port.open({
      baudRate: Number(s.weighingBaudRate || 9600),
      dataBits: Number(s.weighingDataBits || 8),
      stopBits: Number(s.weighingStopBits || 1),
      parity: String(s.weighingParity || 'none').toLowerCase(),
    })
  } catch (e) {
    // Ask again next time rather than retrying a port that will not open.
    globalThis.localStorage?.removeItem(CHOICE)
    throw e
  }
  let reader, timer
  const stop = () => reader?.cancel().catch(() => {})
  try {
    if (signal?.aborted) return
    reader = port.readable.getReader()
    signal?.addEventListener('abort', stop)
    timer = setTimeout(() => reader.cancel().catch(() => {}), 12000)
    const decoder = new TextDecoder()
    let text = '',
      last = null
    for (;;) {
      const { done, value } = await reader.read()
      if (done)
        throw Error('No stable weight. Try again or enter quantity manually.')
      const frames = (text + decoder.decode(value, { stream: true })).split(
        /[\r\n]+/
      )
      text = frames.pop().slice(-128)
      // Some indicators send no line breaks; the unit then ends a reading.
      if (/\d\s*(kg|g)\s*$/i.test(text)) {
        frames.push(text)
        text = ''
      }
      for (const line of frames) {
        if (!line.trim()) continue
        // A live window also shows the weight while the scale is still settling.
        const q = !onWeight && /\bUS\b/i.test(line) ? null : parseScaleWeight(line)
        onFrame?.(line.slice(-128), q, port.getInfo())
        if (onWeight && q != null) {
          clearTimeout(timer)
          // Two equal readings show it really is the scale: remember it.
          if (q === last) globalThis.localStorage?.setItem(CHOICE, identity(port))
          onWeight(q)
        } else if ((q > 0 || (onFrame && q === 0)) && q === last) {
          // It really is the scale: use it without asking from now on.
          globalThis.localStorage?.setItem(CHOICE, identity(port))
          return q
        }
        last = q
      }
    }
  } finally {
    signal?.removeEventListener('abort', stop)
    clearTimeout(timer)
    reader?.releaseLock()
    await port.close()
  }
}
