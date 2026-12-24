import { toast } from 'sonner'
import { useState } from 'react'
import AddNewCouponModal from '../components/AddNewCouponModal'
import {
  PromotionPage,
  PromotionTable,
  api,
  exportRows,
  postMethod,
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
      if (r?.success) {
        setEditing(r.data)
        setOpen(true)
      }
    } catch (e) {
      toast.error(e.response?.data?.message || e.message)
    }
  }
  return (
    <>
      <PromotionPage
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
            <input
              aria-label="From date"
              title="From date"
              className="retail-input"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <input
              aria-label="To date"
              title="To date"
              className="retail-input"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </>
        }
        onReset={() => {
          setFromDate('')
          setToDate('')
        }}
        loading={list.loading}
        pagination={list.pagination}
        page={list.page}
        load={list.load}
        onAdd={() => {
          setEditing(null)
          setOpen(true)
        }}
        onExport={(format) =>
          exportRows('coupons.csv', list.rows, format, 'Coupons')
        }
      >
        <PromotionTable
          rows={list.rows}
          onEdit={edit}
          columns={[
            {
              label: 'S.No',
              render: (_, i) =>
                (list.page - 1) * Number(list.pagination.perPage || 10) + i + 1,
            },
            { label: 'Coupon Code', key: 'couponCode' },
            { label: 'Coupon Name', key: 'couponName' },
            { label: 'Bill Amount', key: 'minAmount' },
            {
              label: 'Discount',
              render: (r) =>
                Number(r.discountPercentage)
                  ? `${r.discountPercentage}%`
                  : r.discountValue || '-',
            },
            { label: 'Expire on', key: 'toDate' },
            {
              label: 'Status',
              render: (r) => (Number(r.status) === 1 ? 'Active' : 'In-Active'),
            },
          ]}
        />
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
