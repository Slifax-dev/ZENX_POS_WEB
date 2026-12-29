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
      icon={Package}
      title={product.productFullName || product.productName || 'Select a variant'}
      close={close}
    >
      <div className="mb-2 flex items-center gap-2 text-sm">
        <span>Available variants</span>
        <span>Code: {product.productCode || '-'}</span>
        <span className="ml-auto rounded-full bg-(--module-selected) px-3 py-1 font-semibold text-(--module-link)">
          {variants.length} variants
        </span>
      </div>
      <p className="variant-hint">Tap a variant to add it to the bill</p>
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

export function ProductMatches({ rows, select, active }) {
  if (!rows.length) return <p className="matches-note">No products found</p>
  return rows.map((item, index) => {
    const pack = formatPackSizeWithUnit(item.packSize, item.unitTypeName)
    const hsn = item.hsnCode ?? item.hsn_code ?? item.hsn
    const ean = item.eanCode ?? item.ean_code
    const discount = parseFloat(item.discountPercentage ?? item.discountPercent ?? item.discount)
    const price = item.salePrice ?? item.sale_price
    const name = String(item.productFullName || item.productName || '')
      .toLocaleLowerCase()
      .replace(/(^|\s)(\S)/g, (_, space, letter) => space + letter.toLocaleUpperCase())
    return (
      <button
        key={item.productId + '-' + item.variantId}
        className="product-match"
        type="button"
        data-active={index === active || undefined}
        ref={index === active ? (node) => node?.scrollIntoView({ block: 'nearest' }) : undefined}
        onClick={() => select(item)}
      >
        <span className="match-info">
          <span className="match-heading">
            <span>{index + 1}.</span>
            <strong title={name}>{name}</strong>
            {pack && <small>- {pack}</small>}
          </span>
          <span className="match-meta">
            {!!hsn && <span>HSN: {hsn}</span>}
            {!!ean && <span>EAN: {ean}</span>}
            {discount > 0 && <span className="match-discount">{discount}% Off</span>}
          </span>
          {item.mrp != null && (
            <span className="match-mrp">MRP: <b>&#8377;{item.mrp}</b></span>
          )}
        </span>
        {price != null && <strong className="match-price">&#8377;{price}</strong>}
      </button>
    )
  })
}
