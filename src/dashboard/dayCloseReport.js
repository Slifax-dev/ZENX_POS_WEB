import { isMatch } from 'date-fns'

export function inputDate(value) {
  if (typeof value !== 'string') return ''
  if (isMatch(value, 'yyyy-MM-dd') && /^\d{4}-\d{2}-\d{2}$/.test(value))
    return value
  if (/^\d{2}-\d{2}-\d{4}$/.test(value) && isMatch(value, 'dd-MM-yyyy'))
    return value.split('-').reverse().join('-')
  return ''
}

function groupByName(details = [], money) {
  const groups = new Map()
  for (const item of details || []) {
    const name = String(item?.name || '').trim() || 'Other'
    const key = name.toLocaleLowerCase()
    const row = groups.get(key) || { name, count: 0, total: 0 }
    row.count++
    row.total += Number(item.amount || 0)
    groups.set(key, row)
  }
  return Array.from(groups.values(), (row) => [
    row.name + ' (' + row.count + ')',
    money(row.total),
  ])
}

export function reportRows(d, money) {
  const gst = d.gstSummary
  const collection = d.collectionSummary || {}
  return {
    payment: (d.paymentSummary || []).map((p) => [
      p.paymentMode,
      money(p.amount),
    ]),
    gst: (gst?.details || []).map((g) => [
      g.taxPercentage + '%',
      money(g.taxableAmount),
      money(g.gstAmount),
      money(g.total),
    ]),
    gstTotal: gst
      ? [
          'TOTAL',
          money(gst.totalTaxable),
          money(gst.totalGstAmount),
          money(gst.grandTotal),
        ]
      : null,
    users: (d.userSummary || []).map((u) => [
      u.name,
      u.totalBills,
      money(u.totalSales),
    ]),
    income: groupByName(d.income?.details, money),
    expenses: groupByName(d.expenses?.details, money),
    incomeTotal: ['TOTAL', money(d.income?.totalIncome)],
    expenseTotal: ['TOTAL', money(d.expenses?.totalExpense)],
    collection: [
      ['Total Sales', money(collection.sales)],
      ['Income', money(collection.income)],
      ['Expenses', money(collection.expenses)],
    ],
    net: ['NET COLLECTION', money(collection.netProfit)],
  }
}

function cell(value) {
  const text = String(value ?? '')
  const safe = /^[\s]*[=+@-]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function reportCsv(rows, metadata) {
  return (
    '\uFEFF' +
    [
      ...metadata,
      [],
      ['Section', 'Description', 'Value'],
      ...rows.payment.map((r) => ['Payment Summary', ...r]),
      ...rows.gst.map(([tax, taxable, amount, total]) => [
        'GST Summary',
        'Tax ' + tax + ' | Taxable ' + taxable,
        'Tax ' + amount + ' | Total ' + total,
      ]),
      ...rows.users.map(([name, bills, sales]) => [
        'User Summary',
        name + ' (' + bills + ' bills)',
        sales,
      ]),
      ...rows.expenses.map((r) => ['Expenses', ...r]),
      ...rows.income.map((r) => ['Income', ...r]),
      ...[...rows.collection, rows.net].map((r) => ['Collection', ...r]),
    ]
      .map((row) => row.map(cell).join(','))
      .join('\r\n')
  )
}
