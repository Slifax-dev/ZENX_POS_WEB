import { toast } from 'sonner'
import OfferIdeas from './OfferIdeas'
import { useState } from 'react'
import AddNewBillBusterScreen from './AddNewBillBusterScreen'
import {
  PromotionPage,
  PromotionTable,
  api,
  exportRows,
  postMethod,
  usePromotionList,
} from './PromotionShared'

export default function BillBusterScreen() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState(null)
  const list = usePromotionList(
    api.zenxposGetBillBusters,
    'billBusters',
    search,
    status
  )
  const edit = async (row) => {
    try {
      const r = await postMethod(api.zenxposGetBillBusterById, { id: row.id })
      if (r?.success) setForm(r.data)
    } catch (e) {
      toast.error(e.response?.data?.message || e.message)
    }
  }
  if (form !== null)
    return (
      <AddNewBillBusterScreen
        editData={form || undefined}
        onBack={() => setForm(null)}
        onSuccess={() => {
          setForm(null)
          list.load(1)
        }}
      />
    )
  return (
    <PromotionPage
      actions={<OfferIdeas />}
      title="Bill Busters"
      description="Manage bill threshold offers, product rewards, and discounts"
      search={search}
      setSearch={setSearch}
      status={status}
      setStatus={setStatus}
      loading={list.loading}
      pagination={list.pagination}
      page={list.page}
      load={list.load}
      onAdd={() => setForm(false)}
      onExport={() => exportRows('bill-busters.csv', list.rows)}
    >
      <PromotionTable
        rows={list.rows}
        onEdit={edit}
        columns={[
          {
            label: '#',
            render: (_, i) =>
              (list.page - 1) * Number(list.pagination.perPage || 10) + i + 1,
          },
          { label: 'Scheme Name', key: 'schemeName' },
          { label: 'Bill Amount', key: 'billAmount' },
          { label: 'Discount %', key: 'discountPercentage' },
          { label: 'From Date', key: 'fromDate' },
          { label: 'To Date', key: 'toDate' },
          {
            label: 'Status',
            render: (r) => (Number(r.status) === 1 ? 'Active' : 'Inactive'),
          },
        ]}
      />
    </PromotionPage>
  )
}
