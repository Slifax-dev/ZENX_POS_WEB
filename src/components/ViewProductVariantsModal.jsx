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
      <div className="flex items-center justify-between">
        <h2>{p.productFullName}</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <div className="totals">
        {[
          p.productCode,
          Number(p.status) ? 'Active' : 'In-Active',
          p.categoryName,
          p.subCategoryName,
          p.brandName,
          p.taxName,
          'HSN ' + p.hsnCode,
          'QOH ' + (p.qoh ?? 0),
          p.unitTypeName,
        ]
          .filter(Boolean)
          .map((v, i) => (
            <span key={i}>{v}</span>
          ))}
      </div>
      <h3>Variants ({variants.length})</h3>
      <Table
        rows={variants.map((v, i) => ({
          ...v,
          serial: i + 1,
          costPrice: money(v.costPrice),
          mrp: money(v.mrp),
          salePrice: money(v.salePrice),
          status: Number(v.status) ? 'Active' : 'In-Active',
        }))}
        columns={{
          serial: 'S.No',
          variantCode: 'Variant Code',
          eanCode: 'EAN',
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
