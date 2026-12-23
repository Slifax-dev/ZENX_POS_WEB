import { useEffect, useRef, useState } from 'react'
import { readScale } from './scale'
import {
  pairPrinter,
  printerName,
  disconnectPrinter,
  sendPrinter,
  drawerPulse,
  printable,
} from './printer'
export default function Diagnostics({ settings }) {
  const [name, setName] = useState(printerName)
  const [baud, setBaud] = useState('9600')
  const [status, show] = useState('')
  const [raw, setRaw] = useState('')
  const [task, setTask] = useState('')
  const controller = useRef(null)
  useEffect(() => () => controller.current?.abort(), [])
  async function run(kind, fn) {
    setTask(kind)
    show('')
    try {
      show(await fn())
    } catch (e) {
      show(e.message || 'Device request failed')
    } finally {
      setTask('')
    }
  }
  function connect(kind) {
    run('pair', async () => {
      setName(await pairPrinter(kind, baud))
      return 'Printer selected for this tab. Run a test before billing.'
    })
  }
  return (
    <div className="space-y-3 rounded-xl border p-4">
      <h3>Receipt printer and cash drawer</h3>
      <p>
        Choose a compatible ESC/POS printer for this tab. System printing
        remains available. USB and serial access require HTTPS or localhost.
      </p>
      <fieldset disabled={!!task} className="flex flex-wrap items-center gap-3">
        <button className="retail-button" onClick={() => connect('usb')}>
          Select USB printer
        </button>
        <label>
          Baud rate{' '}
          <select value={baud} onChange={(e) => setBaud(e.target.value)}>
            {[4800, 9600, 19200, 38400, 57600, 115200].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button className="retail-button" onClick={() => connect('serial')}>
          Select serial printer
        </button>
        {name && (
          <>
            <b>{name}</b>
            <button
              className="retail-button"
              onClick={() => {
                disconnectPrinter()
                setName('')
                show('')
              }}
            >
              Disconnect
            </button>
            <button
              className="retail-button"
              onClick={() =>
                run('print', async () => {
                  await sendPrinter(
                    printable(
                      'ZENX POS\nPrinter test\n0123456789\nTea  2 x 25.00   50.00\n\n\n\n'
                    )
                  )
                  return 'Test sent. Check the paper.'
                })
              }
            >
              Direct print test
            </button>
            <button
              className="retail-button"
              disabled={Number(settings.cashDrawer) !== 1}
              onClick={() => {
                if (confirm('Open the connected cash drawer now?'))
                  run('drawer', async () => {
                    await sendPrinter(drawerPulse(settings.cashDrawerPin))
                    return 'Drawer pulse sent. Check the drawer.'
                  })
              }}
            >
              Test cash drawer
            </button>
          </>
        )}
      </fieldset>
      <h3>Scale test</h3>
      <p>
        Connect a serial scale and wait for two matching readings. Current scale
        settings are used.
      </p>
      <button
        className="retail-button"
        disabled={!!task}
        onClick={() =>
          run('scale', async () => {
            setRaw('')
            const c = new AbortController()
            controller.current = c
            try {
              const kg = await readScale(() => settings, {
                signal: c.signal,
                onFrame: (line, value, info) =>
                  setRaw(
                    'Device ' +
                      (info.usbProductId || 'serial') +
                      ' · ' +
                      line +
                      ' · ' +
                      (value ?? 'unstable')
                  ),
              })
              return c.signal.aborted
                ? 'Stopped'
                : 'Stable weight ' + kg + ' kg'
            } catch (e) {
              if (c.signal.aborted) return 'Stopped'
              throw e
            }
          })
        }
      >
        Connect and test scale
      </button>
      {task === 'scale' && (
        <button
          className="retail-button"
          onClick={() => controller.current?.abort()}
        >
          Stop
        </button>
      )}
      <output className="block">{raw}</output>
      <p role="status">{task ? 'Waiting for device…' : status}</p>
    </div>
  )
}
