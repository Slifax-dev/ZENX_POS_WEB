import test from 'node:test'
import assert from 'node:assert/strict'
import {
  billColumns,
  displayLine,
  shortcut,
} from '../src/dashboard/billingPreferences.js'
test('billing honours enabled columns and display order in either view', () => {
  assert.deepEqual(
    billColumns([
      { appStatus: 1, colName: 'Amount' },
      { appStatus: 0, colName: 'MRP' },
      { appStatus: '1', colName: 'Qty' },
    ]),
    { serial: 'S.No', lineTotal: 'Amount', qty: 'Qty' }
  )
  assert.equal(
    displayLine({ qty: 2, salePrice: 5, discountAmount: 1 }, 2).lineTotal,
    '9.00'
  )
  assert.equal(billColumns(null).qty, 'Quantity')
})
test('billing shortcuts ignore repeats, conflicts, modifiers and unsupported commands', () => {
  const m = [{ keyName: 'Qty Override', shortKey: 'F4' }]
  assert.equal(shortcut({ key: 'F4' }, m), 'qty')
  assert.equal(shortcut({ key: 'F2' }, m), 'help')
  assert.equal(shortcut({ key: 'F4', repeat: true }, m), undefined)
  assert.equal(shortcut({ key: 'F4', altKey: true }, m), undefined)
  assert.equal(shortcut({ key: 'F4' }, [...m, ...m]), undefined)
  assert.equal(
    shortcut({ key: 'F4' }, [{ keyName: 'Unknown', shortKey: 'F4' }]),
    undefined
  )
})
