import { toast } from 'sonner'
import { useState } from 'react'
import AddNewCouponModal from '../components/AddNewCouponModal'
import {
  PromotionPage,
  PromotionTable,
  api,
  exportRows,
  postMethod,
  serialColumn,
  dateColumn,
  statusColumn,
  usePromotionList,
} from './PromotionShared'

export default function CouponScreen() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const apiDate = (value) => (value ? value.split('-').reverse().join('-') : '')
  const list = usePromotionList(
    api.zenxposGetCoupons,
    'coupons',
    search,
    status,
    { fromDate: apiDate(fromDate), toDate: apiDate(toDate) }
  )
  const edit = async (row) => {
    try {
      const r = await postMethod(api.zenxposGetCouponById, { id: row.id })
      if (!r?.success) throw Error(r?.message || 'Could not open this coupon')
      setEditing(r.data)
      setOpen(true)
    } catch (e) {
      toast.error(e.response?.data?.message || e.message)
    }
  }
  const columns = [
    serialColumn(list),
    {
      label: 'Coupon Code',
      text: (r) => r.couponCode || '—',
      render: (r) => <code className="promotion-code">{r.couponCode || '—'}</code>,
    },
    { label: 'Coupon Name', key: 'couponName' },
    { label: 'Bill Amount', key: 'minAmount' },
    {
      label: 'Discount',
      render: (r) =>
        Number(r.discountPercentage)
          ? r.discountPercentage + '%'
          : r.discountValue || '-',
    },
    dateColumn('Expire on'),
    statusColumn(),
  ]
  return (
    <>
      <PromotionPage
        {...list}
        title="Coupons"
        addLabel="New Coupon"
        description="Create or manage coupon offers"
        searchPlaceholder="Search by Coupon Name"
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        extraFilters={
          <>
            <label className="promotion-filters__date">
              From
              <input
                aria-label="From date"
                className="retail-input"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </label>
            <label className="promotion-filters__date">
              To
              <input
                aria-label="To date"
                className="retail-input"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </label>
          </>
        }
        onReset={() => {
          setFromDate('')
          setToDate('')
        }}
        onAdd={() => {
          setEditing(null)
          setOpen(true)
        }}
        onExport={(format) =>
          exportRows('coupons', list.rows, columns, format, 'Coupons')
        }
      >
        <PromotionTable rows={list.rows} onEdit={edit} columns={columns} />
      </PromotionPage>
      <AddNewCouponModal
        isVisible={open}
        editData={editing}
        onClose={() => setOpen(false)}
        onSuccess={() => list.load(1)}
      />
    </>
  )
}
