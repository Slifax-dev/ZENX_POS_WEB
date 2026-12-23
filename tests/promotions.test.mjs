import test from 'node:test'
import assert from 'node:assert/strict'
import { destinationNames } from '../src/dashboard/destinationNames.js'
import { ROUTE_MAP } from '../src/dashboard/menu.js'
import { billBusterChoices } from '../src/dashboard/billBuster.js'

test('promotion menu links resolve to enabled destinations', () => {
  for (const label of [
    'Coupons',
    'Bill Buster',
    'Happy Hours',
    'Product Wise Discounts',
    'Purchase Wise Discounts',
    'Group Wise Discounts',
  ])
    assert.ok(destinationNames.includes(ROUTE_MAP[label]), label)
})
test('Bill Buster uses separate bill and product payloads', () => {
  const [bill, item] = billBusterChoices([
    { discountPercentage: '12.5' },
    { childBillBusters: [{ productId: 4, variantId: 8, freeQty: '2' }] },
  ])
  assert.equal(bill.product, false)
  assert.deepEqual(bill.body, {
    customerId: '',
    discountPercentage: 12.5,
    discountValue: '',
  })
  assert.equal(item.product, true)
  assert.deepEqual(item.body, {
    productId: 4,
    variantId: 8,
    discountPercentage: 0,
    freeQty: 2,
  })
})
test('empty and invalid offers are skipped', () => {
  assert.deepEqual(
    billBusterChoices([
      { discountPercentage: 101 },
      { childBillBusters: [{}] },
    ]),
    []
  )
})

import { apiTime, inputTime } from '../src/screens/promotionTime.js'

test('Happy Hour times round-trip between browser and mobile API', () => {
  for (const [input, api] of [
    ['00:00', '12:00 AM'],
    ['12:00', '12:00 PM'],
    ['14:30', '02:30 PM'],
    ['09:15', '09:15 AM'],
  ]) {
    assert.equal(inputTime(api), input)
    assert.equal(apiTime(input), api)
    assert.equal(inputTime(input), input)
  }
})

import {
  discountDraft,
  existingDiscounts,
  duplicateProduct,
} from '../src/screens/discountDraft.js'
test('discounts use exact variants and preserve saved price IDs', async () => {
  const product = { productId: 1, variantId: 2 }
  const rows = await existingDiscounts(
    async () => ({
      success: true,
      data: [
        { ...product, id: 3, fromDate: '21-12-2026', discounts: [{ id: 7 }] },
        { ...product, id: 4, variantId: 5 },
      ],
    }),
    'lookup',
    product
  )
  assert.equal(rows.length, 1)
  const draft = discountDraft(rows[0])
  assert.equal(draft.fromDate, '2026-12-21')
  assert.equal(draft.discounts[0].id, 7)
  assert.equal(duplicateProduct([product, { ...product }]), true)
  assert.equal(duplicateProduct([product, { ...product, variantId: 3 }]), false)
})
test('only explicit missing discounts resolve as no offers', async () => {
  const missing = async () => {
    throw {
      response: {
        status: 404,
        data: { message: 'No item wise discount found.' },
      },
    }
  }
  assert.deepEqual(await existingDiscounts(missing, 'lookup', {}), [])
  await assert.rejects(
    existingDiscounts(
      async () => {
        throw Error('offline')
      },
      'lookup',
      {}
    ),
    /offline/
  )
})
