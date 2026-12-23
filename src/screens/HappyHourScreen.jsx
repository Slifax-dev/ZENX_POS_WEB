import { toast } from 'sonner'
import OfferIdeas from './OfferIdeas'
import { useState } from 'react'
import AddNewHappyHourScreen from './AddNewHappyHourScreen'
import {
  PromotionPage,
  PromotionTable,
  api,
  exportRows,
  postMethod,
  usePromotionList,
} from './PromotionShared'

export default function HappyHourScreen() {
  const [tab, setTab] = useState('happyHours')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState(null)
  const standard = usePromotionList(
    api.zenxposGetHappyHours,
    'happyHours',
    search,
    status
  )
  const grouped = usePromotionList(
    api.zenxposGetGroupWiseHappyHours,
    'groupWiseHappyHours',
    search,
    status
  )
  const list = tab === 'happyHours' ? standard : grouped
  const refresh = (type) => (type === 'happyHours' ? standard : grouped).load(1)
  const edit = async (row) => {
    const endpoint =
      tab === 'happyHours'
        ? api.zenxposGetHappyHourById
        : api.zenxposGetGroupWiseHappyHourById
    try {
      const r = await postMethod(endpoint, { id: row.id })
      if (r?.success) setForm({ data: r.data, type: tab })
    } catch (e) {
      toast.error(e.response?.data?.message || e.message)
    }
  }
  if (form)
    return (
      <AddNewHappyHourScreen
        editData={form.data}
        initialType={form.type}
        onBack={() => setForm(null)}
        onSuccess={(type) => {
          setTab(type)
          setForm(null)
          refresh(type)
        }}
      />
    )
  return (
    <section className="space-y-4">
      <div className="flex gap-2 border-b border-[var(--border-color)] pb-3">
        <button
          className={tab === 'happyHours' ? 'retail-primary' : 'retail-button'}
          onClick={() => {
            setTab('happyHours')
            setSearch('')
            setStatus('')
          }}
        >
          Product Wise Happy Hours
        </button>
        <button
          className={tab === 'groupWise' ? 'retail-primary' : 'retail-button'}
          onClick={() => {
            setTab('groupWise')
            setSearch('')
            setStatus('')
          }}
        >
          Group Wise Happy Hours
        </button>
      </div>
      <PromotionPage
        actions={<OfferIdeas />}
        title={tab === 'happyHours' ? 'Happy Hours' : 'Group Wise Happy Hours'}
        description="Manage date and time based discounts"
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        loading={list.loading}
        pagination={list.pagination}
        page={list.page}
        load={list.load}
        onAdd={() => setForm({ data: null, type: tab })}
        onExport={() => exportRows('happy-hours.csv', list.rows)}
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
            { label: 'Name', key: 'happyHourName' },
            ...(tab === 'happyHours'
              ? [{ label: 'Discount %', key: 'discountPercentage' }]
              : []),
            {
              label: 'Date Range',
              render: (r) => `${r.fromDate || '—'} – ${r.toDate || '—'}`,
            },
            {
              label: 'Time',
              render: (r) => `${r.fromTime || '—'} – ${r.toTime || '—'}`,
            },
            {
              label: 'Status',
              render: (r) => (Number(r.status) === 1 ? 'Active' : 'Inactive'),
            },
          ]}
        />
      </PromotionPage>
    </section>
  )
}
