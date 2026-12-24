import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { moduleNames, reports, childrenOf } from '../src/modules/routes.js'
import { destinationNames } from '../src/dashboard/destinationNames.js'
import { ROUTE_MAP, purchaseScreens } from '../src/dashboard/menu.js'
import {
  initialReportFilters,
  reportPayload,
  reportConfig,
} from '../src/modules/utils/reportRequests.js'
import { matrix, cell } from '../src/modules/exports.js'

test('all POS and Purchase menu items are registered with corresponding screens', () => {
  assert.equal(moduleNames.length, 34)
  assert.equal(new Set(moduleNames).size, 34)
  for (const name of [
    ...Object.values(ROUTE_MAP),
    ...purchaseScreens.map((p) => p.name),
  ])
    assert.ok(name === 'Dashboard' || destinationNames.includes(name), name)
  for (const name of [...moduleNames, ...Object.values(childrenOf)]) {
    const target = reports[name] ? 'DataReportScreen' : name
    assert.ok(
      ['', 'purchase/'].some((dir) =>
        existsSync(
          new URL(
            '../src/modules/screens/' + dir + target + '.jsx',
            import.meta.url
          )
        )
      ),
      name
    )
  }
})
test('all 14 reports preserve their endpoint, paging and export options', () => {
  assert.deepEqual(Object.values(reports).sort(), Object.keys(reportConfig).sort())
  for (const kind of Object.values(reports)) {
    const filters = initialReportFilters(kind)
    assert.match(reportConfig[kind].endpoint, /^api\/get\w+Report$/)
    assert.equal(reportPayload(kind, filters, 3).page, 3)
    assert.equal(reportPayload(kind, filters, 1, true).exportAll, true)
  }
})
test('stock status uses point-in-time quantity filters and exact product code', () => {
  const f = {
    ...initialReportFilters('stock'),
    quantityOperator: 'lt',
    quantity: '10',
    itemCode: ' P01 ',
    itemName: 'Old name',
  }
  const p = reportPayload('stock', f)
  assert.equal(p.asOnDate, f.asOnDate)
  assert.ok(!('fromDate' in p))
  assert.equal(p.quantity, 10)
  assert.equal(p.itemName, null)
  assert.equal(p.itemCode, 'P01')
})
test('exports preserve column order, negative amounts and quoted user input', () => {
  assert.deepEqual(
    matrix([
      { code: 'P', qty: 2 },
      { qty: 1, code: 'Q' },
    ]),
    [
      ['code', 'qty'],
      ['P', 2],
      ['Q', 1],
    ]
  )
  assert.equal(cell(-2), '"-2"')
  assert.equal(cell('=1+1'), '"\'=1+1"')
  assert.equal(cell('6"'), '"6"""')
})

import { reportColumns } from '../src/modules/utils/reportColumns.js'
import { buildPaymentCrossTab, exportReportRows, reportSelection } from '../src/modules/utils/reportRequests.js'

test('collection groups amounts by date and mode and preserves the server grand total', () => {
  const rows = [
    { date: '01-12-2026', paymentMode: 'Cash', totalCollection: '10.25' },
    { date: '01-12-2026', paymentMode: 'Cash', totalCollection: 4 },
    { date: '02-12-2026', paymentMode: 'UPI', totalCollection: 2 },
  ]
  const pivot = buildPaymentCrossTab(rows, [], 40)
  assert.equal(pivot.rows.length, 2)
  assert.equal(pivot.rows[0].rowTotal, 14.25)
  assert.equal(pivot.totals.paymentMode_1, 2)
  assert.equal(pivot.totals.rowTotal, 40)
  assert.equal(buildPaymentCrossTab(rows).totals.rowTotal, 16.25)
  const filters = { ...initialReportFilters('payment'), crossTab: true, userId: 4, paymentModeId: 5 }
  const request = reportPayload('payment', filters)
  assert.deepEqual([request.crossTab, request.userId, request.paymentModeId], [true, 4, 5])
})

test('tax exports include dynamic rates and retain numeric totals', () => {
  const columns = reportColumns('tax', 'detailed', false, [0, 5, 18])
  const rows = exportReportRows([{ billNo: 'B1', gst5Sales: 20 }], columns, { salesTax5: 1, totalAmount: 21 })
  assert.equal(rows[0]['GST 5% Sales'], 20)
  assert.equal(rows[1]['Tax 5%'], 1)
  assert.equal(rows[1]['Total Amount'], 21)
  assert.ok('Tax 18%' in rows[0] && 'Tax 0%' in rows[0])
})

test('variant lookup and report-specific fields follow mobile selection rules', () => {
  const variants = [{ value: 7, productName: 'Tea' }, { value: 8, productName: 'Tea' }]
  assert.equal(reportSelection(variants.slice(0, 1)).value, 7)
  assert.equal(reportSelection(variants).value, null)
  assert.equal(reportSelection(variants, 8).value, 8)
  const keys = (kind, type) => reportColumns(kind, type).map(column => column.key)
  for (const kind of ['sales', 'customer', 'in', 'out', 'adjustment', 'profit', 'movement', 'stock']) {
    assert.ok(!keys(kind, 'summary').includes('variantCode'), kind)
    assert.ok(keys(kind, 'detailed').includes('variantCode'), kind)
  }
  assert.ok(keys('in', 'detailed').includes('freeQty'))
  assert.ok(!keys('bills', 'hideSM').includes('smCode'))
  assert.ok(keys('salesman', 'commission').includes('commissionAmount'))
  assert.ok(keys('salesman', 'sale').includes('salesValue'))
})
