import test from 'node:test'
import assert from 'node:assert/strict'
import { updateTables } from '../src/dashboard/tableState.js'
import { paymentCode } from '../src/dashboard/receiptPrint.js'
import { readScale, parseScaleWeight } from '../src/dashboard/scale.js'
import {
  disconnectPrinter,
  forgetPrinter,
  drawerPulse,
  pairPrinter,
  openAfterSale,
  printable,
  sendPrinter,
} from '../src/dashboard/printer.js'
test('reservation, seating and shift enforce capacity and preserve party', () => {
  let rows = []
  for (const name of ['A', 'B', 'C'])
    rows = updateTables(rows, name, 'add', {
      name,
      floor: 'Ground',
      capacity: name === 'B' ? 1 : 4,
    })
  const party = {
    guest: 'Guest',
    waiter: 'Team',
    time: '2099-01-01T10:00',
    guests: 3,
  }
  assert.throws(() =>
    updateTables(rows, 'D', 'add', { name: 'a', floor: 'Ground', capacity: 2 })
  )
  assert.throws(() =>
    updateTables(rows, 'A', 'reserve', { ...party, time: '2001-01-01' })
  )
  rows = updateTables(rows, 'A', 'reserve', party)
  assert.equal(rows[0].status, 'Reserved')
  rows = updateTables(rows, 'A', 'seat', party)
  assert.throws(() => updateTables(rows, 'A', 'shift', { target: 'B' }))
  rows = updateTables(rows, 'A', 'shift', { target: 'C' })
  assert.equal(rows[0].party, null)
  assert.equal(rows[2].party.guests, 3)
  rows = updateTables(rows, 'C', 'ready')
  assert.equal(rows[2].status, 'Ready to Bill')
  rows = updateTables(rows, 'C', 'release')
  assert.equal(rows[2].party, null)
  rows = updateTables(rows, 'C', 'maintenance')
  assert.throws(() => updateTables(rows, 'C', 'seat', party))
})
test('UPI codes use merchant address, exact amount and bill reference', () => {
  const url = new URL(paymentCode('shop@bank', 'A & B', 55, 19.5))
  assert.equal(url.searchParams.get('am'), '19.50')
  assert.equal(url.searchParams.get('pa'), 'shop@bank')
  assert.equal(url.searchParams.get('pn'), 'A & B')
  assert.equal(url.searchParams.get('tn'), 'Bill 55')
  assert.equal(paymentCode('', 'shop', 2, 5), '')
})
test('ESC/POS test, drawer pin, disabled auto-open and scale stability', async () => {
  const sent = []
  for (const value of ['ST,250 g', 'ST,GS,+0.250kg', '0,250 kg'])
    assert.equal(parseScaleWeight(value), 0.25)
  let read = false
  let closed = 0
  const port = {
    open: async () => {},
    close: async () => {
      closed++
    },
    getInfo: () => ({ usbProductId: 7 }),
    writable: {
      getWriter: () => ({ write: (b) => sent.push([...b]), releaseLock() {} }),
    },
    readable: {
      getReader: () => ({
        read: async () => {
          if (read) return { done: true }
          read = true
          return {
            value: new TextEncoder().encode('US,20kg\nST,250 g\nST,250 g\n'),
          }
        },
        releaseLock() {},
      }),
    },
  }
  Object.defineProperty(navigator, 'serial', {
    configurable: true,
    value: { requestPort: async () => port },
  })
  try {
    await pairPrinter('serial', 9600)
    await sendPrinter(printable('TEST'))
    await openAfterSale({ cashDrawer: 1, openDrawerAfterSale: 0 })
    assert.equal(sent.length, 1)
    await openAfterSale({
      cashDrawer: 1,
      cashDrawerPin: 1,
      openDrawerAfterSale: 1,
    })
    assert.deepEqual(sent[1], [27, 112, 1, 50, 200])
    assert.equal(drawerPulse(0)[2], 0)
    assert.equal(await readScale(() => ({})), 0.25)
    assert.equal(closed, 3)
  } finally {
    disconnectPrinter()
    delete navigator.serial
  }
})
test('USB printer claims printer-class bulk output and closes after writing', async () => {
  let closed = false
  const device = {
    configuration: {
      interfaces: [
        {
          interfaceNumber: 3,
          alternate: {
            interfaceClass: 7,
            endpoints: [{ type: 'bulk', direction: 'out', endpointNumber: 2 }],
          },
        },
      ],
    },
    open: async () => {},
    claimInterface: async (n) => assert.equal(n, 3),
    transferOut: async (n, b) => {
      assert.equal(n, 2)
      return { status: 'ok', bytesWritten: b.length }
    },
    close: async () => {
      closed = true
    },
  }
  Object.defineProperty(navigator, 'usb', {
    configurable: true,
    value: { requestDevice: async () => device },
  })
  try {
    await pairPrinter('usb')
    await sendPrinter(printable('test'))
    assert.ok(closed)
  } finally {
    disconnectPrinter()
    delete navigator.usb
  }
})
test('the chosen printer is remembered and reconnected, and jobs are queued', async () => {
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  }
  const order = []
  const port = {
    getInfo: () => ({ usbVendorId: 1, usbProductId: 2 }),
    open: async () => order.push('open'),
    close: async () => order.push('close'),
    writable: {
      getWriter: () => ({ write: async () => order.push('write'), releaseLock() {} }),
    },
  }
  Object.defineProperty(navigator, 'serial', {
    configurable: true,
    value: { requestPort: async () => port, getPorts: async () => [port] },
  })
  try {
    await pairPrinter('serial', 9600)
    disconnectPrinter()
    await Promise.all([sendPrinter(printable('A')), sendPrinter(printable('B'))])
    assert.deepEqual(order, ['open', 'write', 'close', 'open', 'write', 'close'])
    forgetPrinter()
    await assert.rejects(sendPrinter(printable('C')), /Select the receipt printer/)
  } finally {
    disconnectPrinter()
    delete navigator.serial
    delete globalThis.localStorage
  }
})
