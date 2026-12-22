import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  inputDate,
  reportRows,
  reportCsv,
} from '../src/dashboard/dayCloseReport.js'
test('Day Close accepts business and input dates and rejects invalid days', () => {
  assert.equal(inputDate('29-02-2024'), '2024-02-29')
  assert.equal(inputDate('2026-12-01'), '2026-12-01')
  assert.equal(inputDate('31-02-2026'), '')
  assert.equal(inputDate(null), '')
})
test('Day Close groups entries, preserves server totals and quotes CSV', () => {
  const rows = reportRows(
    {
      expenses: {
        details: [
          { name: ' Rent', amount: '4' },
          { name: 'rent ', amount: 9 },
          { name: '', amount: 8 },
        ],
        totalExpense: 21,
      },
      collectionSummary: { netProfit: 42 },
      gstSummary: { totalTaxable: 29, totalGstAmount: 1, grandTotal: 30 },
      userSummary: [{ name: '=A,"B"', totalBills: 2, totalSales: 4 }],
    },
    String
  )
  assert.deepEqual(rows.expenses, [
    ['Rent (2)', '13'],
    ['Other (1)', '8'],
  ])
  assert.deepEqual(rows.gstTotal, ['TOTAL', '29', '1', '30'])
  assert.deepEqual(rows.net, ['NET COLLECTION', '42'])
  assert.match(reportCsv(rows, []), /'=A,""B""/)
})
