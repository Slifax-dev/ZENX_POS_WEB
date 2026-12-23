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

export async function readScale(settings, { onFrame, signal } = {}) {
  if (!navigator.serial)
    throw Error(
      'Use Chrome or Edge on HTTPS for serial scales, or enter the quantity manually'
    )
  const port = await navigator.serial.requestPort()
  const s = await settings()
  if (signal?.aborted) return
  await port.open({
    baudRate: Number(s.weighingBaudRate || 9600),
    dataBits: Number(s.weighingDataBits || 8),
    stopBits: Number(s.weighingStopBits || 1),
    parity: String(s.weighingParity || 'none').toLowerCase(),
  })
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
      for (const line of frames) {
        if (!line.trim()) continue
        const q = /\bUS\b/i.test(line) ? null : parseScaleWeight(line)
        onFrame?.(line.slice(-128), q, port.getInfo())
        if ((q > 0 || (onFrame && q === 0)) && q === last) return q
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
