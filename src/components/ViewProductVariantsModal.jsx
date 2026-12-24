import { useRef, useEffect } from 'react'
import { money } from '../dashboard/operations'
import { Table } from '../dashboard/Tables'
export default function ViewProductVariantsModal({ data, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  const { productDetails: p, variants = [] } = data
  return (
    <dialog
      className="pos-page products product-modal"
      ref={ref}
      onCancel={onClose}
      aria-label="Product details"
    >
      <div className="flex items-center justify-between gap-3 [&_button]:shrink-0">
        <div>
          <h2>{p.productFullName}</h2>
          <small>
            Code {p.productCode} · {Number(p.status) ? 'Active' : 'Inactive'}
          </small>
        </div>
        <button onClick={onClose}>Close</button>
      </div>
      <dl className="product-facts">
        {Object.entries({
          Category: p.categoryName,
          'Sub Category': p.subCategoryName,
          Brand: p.brandName,
          GST: p.taxName,
          HSN: p.hsnCode,
          QOH: [p.qoh ?? 0, p.unitTypeName].filter((v) => v != null).join(' '),
        }).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || '—'}</dd>
          </div>
        ))}
      </dl>
      <h3>Variants ({variants.length})</h3>
      <Table
        rows={variants.map((v, i) => ({
          ...v,
          serial: i + 1,
          variantQty: v.variantQty ?? 0,
          costPrice: money(v.costPrice),
          mrp: money(v.mrp),
          salePrice: money(v.salePrice),
          status: Number(v.status) ? 'Active' : 'In-Active',
        }))}
        columns={{
          serial: 'S.No',
          variantCode: 'Variant Code',
          eanCode: 'EAN Code',
          variantQty: 'Variant Qty',
          packSize: 'Pack Size',
          costPrice: 'Cost',
          mrp: 'MRP',
          salePrice: 'Sale Price',
          priority: 'Priority',
          status: 'Status',
        }}
      />
    </dialog>
  )
}
