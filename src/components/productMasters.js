import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { active, result } from '../dashboard/operations'
import { norm } from '../screens/productModel'
export const masters = {
  categoryId: ['Category', 'Category', 'categories', 'category'],
  subCategoryId: ['Subcategory', 'SubCategory', 'subCategories', 'subCategory'],
  brandId: ['Brand', 'Brand', 'brands', 'brand'],
  unitTypeId: ['Unit Type', 'UnitType', 'unitTypes', 'unit'],
  taxId: ['Tax / GST', 'Tax', 'taxes', 'tax'],
  sizeId: ['Size', 'Size', 'sizes', 'size'],
  colourId: ['Colour', 'Colour', 'colours', 'colour'],
}
export async function selectMaster(key, item, categoryId, manualCode) {
  if (item?.id) return item.id
  const [label, type, collection] = masters[key]
  const prefix = key.slice(0, -2)
  const name = item.name.trim()
  const parent =
    key === 'subCategoryId' ? { categoryId: Number(categoryId) } : {}
  if (key === 'subCategoryId' && !categoryId)
    throw Error('Choose a category first.')
  const list = async () =>
    (
      await result(
        postMethod(
          api['zenxposGet' + collection[0].toUpperCase() + collection.slice(1)],
          { ...active, ...parent }
        )
      )
    )[collection] || []
  const match = (rows) =>
    rows.find((row) => norm(row[prefix + 'Name']) === norm(name))
  const rows = await list()
  const existing = match(rows)
  if (existing && !manualCode) return existing.id
  if (existing) throw Error(label + ' already exists.')
  const code =
    manualCode ||
    (key === 'taxId'
      ? String(item.percent)
      : name
          .replace(/[^a-z0-9]/gi, '')
          .slice(0, 30)
          .toUpperCase())
  await result(
    postMethod(api['zenxposAdd' + type], {
      [prefix + 'Code']: code,
      [prefix + 'Name']: name,
      status: 1,
      ...parent,
      ...(key === 'categoryId' ? { printerPath: '' } : {}),
      ...(key === 'taxId' ? { taxPercent: Number(item.percent) } : {}),
    })
  )
  const created = match(await list())
  if (!created) throw Error(label + ' saved. Refresh the list to select it.')
  return created.id
}
