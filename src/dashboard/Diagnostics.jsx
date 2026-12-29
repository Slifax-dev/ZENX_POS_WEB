import { useEffect, useRef, useState } from 'react'
import { readScale } from './scale'
import {
  pairPrinter,
  printerName,
  forgetPrinter,
  restorePrinter,
  sendPrinter,
  drawerPulse,
  printable,
} from './printer'
const button =
  'min-h-9 rounded-md border border-(--border-color) bg-(--dropdown-bg) px-3 text-[13px] font-medium text-(--module-link) hover:bg-(--table-hover) disabled:cursor-not-allowed disabled:opacity-50'
const card =
  'min-w-0 rounded-lg border border-(--border-color) bg-(--dropdown-bg) p-4'
const heading = 'text-sm font-semibold text-(--text-color)'
const hint = 'mb-3 mt-1 text-[13px] text-(--muted-color)'
export default function Diagnostics({ settings }) {
  const [name, setName] = useState(printerName)
  const [baud, setBaud] = useState('9600')
  const [status, show] = useState('')
  const [raw, setRaw] = useState('')
  const [task, setTask] = useState('')
  const controller = useRef(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    restorePrinter().then(setName)
  }, [])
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
      return 'Printer saved on this computer. Run a test before billing.'
    })
  }
  return (
    <div className="grid grid-cols-1 gap-3 @[760px]:grid-cols-2">
      <section className={card}>
      <h3 className={heading}>Printer and cash drawer test</h3>
      <p className={hint}>
        Choose a compatible ESC/POS printer for this computer. System printing
        remains available. USB and serial access require HTTPS or localhost.
      </p>
      <fieldset disabled={!!task} className="flex flex-wrap items-center gap-2 text-[13px]">
        <button className={button} onClick={() => connect('usb')}>
          Select USB printer
        </button>
        <label className="flex items-center gap-2">
          Baud rate
          <select className="rounded-md border border-(--border-color) bg-(--dropdown-bg)" value={baud} onChange={(e) => setBaud(e.target.value)}>
            {[4800, 9600, 19200, 38400, 57600, 115200].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button className={button} onClick={() => connect('serial')}>
          Select serial printer
        </button>
        {name && (
          <>
            <b>{name}</b>
            <button
              className={button}
              onClick={() => {
                forgetPrinter()
                setName('')
                show('')
              }}
            >
              Disconnect
            </button>
            <button
              className={button}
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
              className={button}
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
      </section>
      <section className={card}>
      <h3 className={heading}>Scale test</h3>
      <p className={hint}>
        Connect a serial scale and wait for two matching readings. Current scale
        settings are used.
      </p>
      <button
        className={button}
        disabled={!!task}
        onClick={() =>
          run('scale', async () => {
            setRaw('')
            const c = new AbortController()
            controller.current = c
            try {
              const kg = await readScale(() => settings, {
                signal: c.signal,
                choose: true,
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
          className={button}
          onClick={() => controller.current?.abort()}
        >
          Stop
        </button>
      )}
      <output className="mt-2 block text-[13px]">{raw}</output>
      </section>
      <p role="status" className="text-[13px] text-(--muted-color) @[760px]:col-span-2">{task ? 'Waiting for device…' : status}</p>
    </div>
  )
}
