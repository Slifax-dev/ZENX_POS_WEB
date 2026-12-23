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
  assert.equal(moduleNames.length, 33)
  assert.equal(new Set(moduleNames).size, 33)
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
test('all 13 reports preserve their endpoint, paging and export options', () => {
  assert.equal(Object.keys(reports).length, 13)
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
