import test from 'node:test'
import assert from 'node:assert/strict'
import {
  productDetails,
  variantBody,
  variantRows,
  priceChange,
  margin,
  nextCode,
  sourceBody,
  emptyVariant,
} from '../src/screens/productModel.js'

const valid = {
  ...emptyVariant,
  variantCode: 'P-001',
  packSize: '1',
  eanCode: '01234',
  basicCost: 100,
  costPrice: 105,
  mrp: 150,
  salePrice: 125,
  wholeSalePrice: 120,
}
const header = {
  productCode: 'P',
  productShortName: 'Tea',
  productFullName: 'Green Tea',
  categoryId: '7',
  taxId: '3',
  unitTypeId: '5',
  hsnCode: '0902',
  status: 1,
}
test('Product header preserves HSN, optional fields and explicit image removal', () => {
  const add = productDetails(header)
  assert.equal(add.hsnCode, '0902')
  assert.equal(add.categoryId, 7)
  assert.equal(add.subCategoryId, null)
  assert.ok(!('productImage' in add))
  const edit = productDetails(header, 9, true)
  assert.equal(edit.productId, 9)
  assert.equal(edit.productImage, null)
  for (const patch of [
    { productFullName: '12' },
    { productShortName: '' },
    { categoryId: '' },
    { unitTypeId: '' },
    { taxId: null },
    { hsnCode: '123456789' },
  ])
    assert.throws(() => productDetails({ ...header, ...patch }))
})
test('GST works both ways and margin uses the selected selling price', () => {
  assert.equal(priceChange('basicCost', '100', 5).costPrice, '105.00')
  assert.equal(priceChange('costPrice', '105', 5).basicCost, '100.00')
  assert.equal(margin(valid), '30.00')
  assert.equal(margin({ ...valid, marginOn: 'Sale Price' }), '16.00')
  assert.equal(margin({ ...valid, marginOn: 'WS Price' }), '12.50')
})
test('Pack size round trip, EAN leading zeros, duplicates and editing the same row', () => {
  const saved = variantBody(valid, 'Kg')
  assert.equal(saved.packSize, '1 Kg')
  assert.equal(saved.eanCode, '01234')
  const rows = variantRows({ variants: [{ ...saved, id: 22 }] }, 'kg')
  assert.equal(rows[0].variantId, 22)
  assert.equal(rows[0].packSize, '1')
  assert.deepEqual(variantBody(rows[0], 'Kg', rows, 0), saved)
  assert.throws(
    () => variantBody({ ...valid, packSize: '1 kg', eanCode: '' }, 'Kg', rows),
    /pack size/
  )
  assert.throws(
    () => variantBody({ ...valid, packSize: '2' }, 'Kg', rows),
    /EAN/
  )
  assert.equal(variantBody({ ...valid, eanCode: '' }, 'Kg').eanCode, null)
})
test('Price bounds, required fields and priority', () => {
  for (const patch of [
    { mrp: 104 },
    { salePrice: 104 },
    { wholeSalePrice: 151 },
    { priority: 1.5 },
    { salePrice: '' },
    { costPrice: '1..4' },
    { packSize: '' },
  ])
    assert.throws(() => variantBody({ ...valid, ...patch }, 'Kg'))
  assert.doesNotThrow(() =>
    variantBody({ ...valid, salePrice: 105, wholeSalePrice: 150 }, 'Kg')
  )
})
test('Variant preview handles unsaved rows, gaps and code limit', () => {
  assert.equal(nextCode('P-001', [valid]), 'P-002')
  assert.equal(nextCode('P-001', [{ variantCode: 'P-002' }]), 'P-001')
  assert.equal(nextCode('P-999', [{ variantCode: 'P-999' }]), '')
})
test('Purchase settings stay with the variant after priority sorting', () => {
  const value = {
    suppliers: [{ id: 2 }],
    rows: {
      'P-001': {
        minStock: 1,
        maxStock: 4,
        purchaseUnit: 'Box',
        conversion: 12,
      },
    },
  }
  const saved = [
    { variantId: 7, variantCode: 'P-001' },
    { variantId: 8, variantCode: 'P-002' },
  ]
  const data = sourceBody(value, [{ variantCode: 'P-002' }, valid], saved)
  assert.deepEqual(data.supplierIds, ['2'])
  assert.equal(data.variants[1].variantId, '7')
  assert.equal(data.variants[1].conversion, 12)
  assert.throws(() => sourceBody(value, [valid], []))
  for (const patch of [
    { conversion: 0 },
    { minStock: 5 },
    { minStock: -1 },
    { maxStock: 'bad' },
  ])
    assert.throws(() =>
      sourceBody(
        { ...value, rows: { 'P-001': { ...value.rows['P-001'], ...patch } } },
        [valid]
      )
    )
})
