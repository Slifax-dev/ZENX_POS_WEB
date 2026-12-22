import { useEffect, useEffectEvent, useRef, useState } from 'react'

export default function BarcodeScanner({ close, onRead }) {
  const ref = useRef(null)
  const video = useRef(null)
  const [error, setError] = useState('')
  const accept = useEffectEvent((value) => onRead(value))
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    let stopped = false,
      stream,
      controls,
      previous = '',
      count = 0
    function release() {
      controls?.stop()
      stream?.getTracks().forEach((track) => track.stop())
    }
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw Error('Camera scanning requires a secure browser connection.')
        const { BrowserMultiFormatOneDReader, BarcodeFormat } = await import(
          '@zxing/browser'
        )
        if (stopped) return
        const formats = new Set(
          [
            'EAN_13',
            'EAN_8',
            'CODE_128',
            'CODE_39',
            'CODE_93',
            'UPC_A',
            'UPC_E',
          ].map((name) => BarcodeFormat[name])
        )
        const reader = new BrowserMultiFormatOneDReader(undefined, {
          delayBetweenScanSuccess: 140,
        })
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        })
        if (stopped) {
          release()
          return
        }
        controls = await reader.decodeFromStream(
          stream,
          video.current,
          (result) => {
            if (stopped || !result || !formats.has(result.getBarcodeFormat()))
              return
            const value = result.getText().trim()
            if (!value) return
            count = previous === value ? count + 1 : 1
            previous = value
            if (count >= 3) {
              stopped = true
              accept(value)
            }
          }
        )
        if (stopped) release()
      } catch (e) {
        release()
        if (!stopped) setError(e.message || 'Unable to start the camera.')
      }
    }
    start()
    return () => {
      stopped = true
      release()
    }
  }, [])
  return (
    <dialog
      className="product-modal small"
      ref={ref}
      aria-label="Scan barcode"
      onCancel={close}
    >
      <h3>Scan barcode</h3>
      <video hidden={!!error} muted playsInline ref={video} />
      {error ? (
        <p role="alert">{error} Enter the EAN or use a USB scanner.</p>
      ) : (
        <p>Keep the barcode steady inside the frame.</p>
      )}
      <button onClick={close}>Close</button>
    </dialog>
  )
}
