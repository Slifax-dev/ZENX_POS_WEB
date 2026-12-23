import test from 'node:test'
import assert from 'node:assert/strict'
import { quote, discountBody } from '../src/dashboard/tenders.js'
import { parseScaleWeight } from '../src/dashboard/scale.js'
import {
  refundPaymentSplit,
  originalPaymentShares,
} from '../src/dashboard/refundPayments.js'
const cash = { id: 1, paymentMode: 'Cash', allowChange: 1 },
  card = { id: 2, paymentMode: 'Card' }
test('cash, split, change and duplicates', () => {
  const q = quote(90.6, cash, [{ mode: card, amount: 21 }], 100)
  assert.equal(q.total, 91)
  assert.equal(q.change, 30)
  assert.equal(q.payments[0].cashChange, 30)
  assert.ok(quote(90, card, [], 91).error)
  assert.ok(quote(90, cash, [], 89).error)
  assert.ok(quote(90, cash, [{ mode: cash, amount: 10 }], '').error)
  assert.equal(
    quote(90.6, { id: 3, paymentMode: 'Cashfree' }, [], '').total,
    90.6
  )
})
test('discount limits and scale units', () => {
  assert.throws(() => discountBody('101%', 120))
  assert.throws(() => discountBody('40', 30))
  assert.equal(discountBody('10%', 80).discountPercentage, 10)
  assert.equal(parseScaleWeight('1250 g'), 1.25)
  assert.equal(parseScaleWeight('ST,GS,+0.525kg'), 0.525)
})
test('refund subtracts cash change before splitting', () => {
  const shares = originalPaymentShares([
    { paymentModeId: 1, amount: 60 },
    { paymentModeId: 1, amount: 10, tenderedChange: 2 },
    { paymentModeId: 2, amount: 50 },
  ])
  assert.deepEqual(
    refundPaymentSplit(shares, 10.01).map((p) => p.amount),
    [5.01, 5]
  )
})
