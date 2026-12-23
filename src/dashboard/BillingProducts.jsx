import { Package } from 'lucide-react'
import { SaleDialog } from './SaleDialog'
import { money } from './operations'
import { formatPackSizeWithUnit } from './productDisplay'

export function VariantPicker({ variants, close, select }) {
  const product = variants[0]
  return (
    <SaleDialog
      wide
      kind="variants"
      title={product.productFullName || product.productName || 'Select a variant'}
      close={close}
    >
      <div className="mb-2 flex items-center gap-2 text-sm">
        <Package size={18} className="text-(--module-link)" />
        <span>Code: {product.productCode || '-'}</span>
        <span className="ml-auto rounded-full bg-(--module-selected) px-3 py-1 font-semibold text-(--module-link)">
          {variants.length} variants
        </span>
      </div>
      <div className="max-h-[60dvh] overflow-auto rounded-lg [border:var(--line)]">
        <table className="min-w-[610px]! tabular-nums [&_td]:px-3! [&_td]:py-2! [&_th]:sticky [&_th]:top-0 [&_th]:bg-(--module-selected)! [&_th]:px-3! [&_th]:py-2!">
          <thead>
            <tr>
              {['S.No', 'Pack Size', 'EAN', 'MRP', 'SP', 'Priority', 'Action'].map(label => (
                <th scope="col" key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {variants.map((item, index) => (
              <tr
                key={item.variantId}
                onClick={() => select(item)}
                className="cursor-pointer hover:[&_td]:bg-(--module-selected)! focus-within:[&_td]:bg-(--module-selected)!"
              >
                <td>{index + 1}</td>
                <td className="font-semibold">{formatPackSizeWithUnit(item.packSize, item.unitTypeName) || '-'}</td>
                <td>{item.eanCode || '-'}</td>
                <td>{money(item.mrp)}</td>
                <td className="font-semibold">{money(item.salePrice)}</td>
                <td>{item.priority ?? '-'}</td>
                <td>
                  <button type="button" className="primary min-h-8! px-3! py-1!" aria-label={'Select variant ' + (index + 1)}>
                    Select
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SaleDialog>
  )
}

export function ProductMatches({ rows, select, details, weigh }) {
  if (!rows.length) return <p className="p-2">No products found</p>
  return rows.map(item => {
    const pack = formatPackSizeWithUnit(item.packSize, item.unitTypeName)
    const hsn = item.hsnCode ?? item.hsn_code ?? item.hsn
    const ean = item.eanCode ?? item.ean_code
    const discount = parseFloat(item.discountPercentage ?? item.discountPercent ?? item.discount)
    const price = item.salePrice ?? item.sale_price
    return (
      <div key={item.productId + '-' + item.variantId} className="flex flex-wrap items-center gap-2 [border-top:var(--line)] py-1 hover:bg-(--module-selected)">
        <button
          type="button"
          className="flex min-w-[180px] flex-1 items-center justify-between gap-3 border-0! bg-transparent! text-left"
          onClick={() => select(item)}
        >
          <span className="grid min-w-0 gap-1 wrap-anywhere">
            <strong className="text-sm">{item.productFullName || item.productName}{pack && ' - ' + pack}</strong>
            <span className="flex flex-wrap gap-x-3 text-(--muted-color)">
              {item.variantCode && <span>{item.variantCode}</span>}
              {hsn && <span>HSN: {hsn}</span>}
              {ean && <span>EAN: {ean}</span>}
              {discount > 0 && <span className="font-semibold text-(--module-success)">{discount}% Off</span>}
              {item.mrp != null && (
                <span className={price != null && Number(item.mrp) > Number(price) ? 'line-through' : ''}>
                  MRP: {money(item.mrp)}
                </span>
              )}
            </span>
          </span>
          {price != null && <strong className="text-base text-(--module-link)">{money(price)}</strong>}
        </button>
        <button type="button" onClick={() => details(item)}>Details</button>
        {!!Number(item.allowWeighingScale) && !!Number(item.allowDecimals) && (
          <button type="button" onClick={() => weigh(item)}>Weigh</button>
        )}
      </div>
    )
  })
}
