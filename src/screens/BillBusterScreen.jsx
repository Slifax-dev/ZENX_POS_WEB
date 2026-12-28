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
  serialColumn,
  dateColumn,
  statusColumn,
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
      if (!r?.success) throw Error(r?.message || 'Could not open this offer')
      setForm(r.data)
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
  const items = (r, key) =>
    r.discounts?.map((discount) => discount[key]).join(', ') || '-'
  const columns = [
    serialColumn(list),
    { label: 'Bill Buster Name', key: 'schemeName' },
    { label: 'Bill Amount', key: 'billAmount' },
    {
      label: 'Discount',
      render: (r) =>
        Number(r.discountPercentage) ? Number(r.discountPercentage) + '%' : '-',
    },
    dateColumn('Expires On'),
    { label: 'Free Item', render: (r) => items(r, 'productFullName') },
    { label: 'Pack Size', render: (r) => items(r, 'packSize') },
    statusColumn(),
  ]
  return (
    <PromotionPage
      {...list}
      actions={<OfferIdeas />}
      title="Bill Buster"
      description="Rewards when a bill crosses an amount"
      searchPlaceholder="Search by Bill Buster Name"
      search={search}
      setSearch={setSearch}
      status={status}
      setStatus={setStatus}
      onAdd={() => setForm(false)}
      onExport={(format) =>
        exportRows('bill-busters', list.rows, columns, format, 'Bill Buster')
      }
    >
      <PromotionTable rows={list.rows} onEdit={edit} columns={columns} />
    </PromotionPage>
  )
}
