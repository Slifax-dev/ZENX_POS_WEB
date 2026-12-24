import { toast } from 'sonner'
import OfferIdeas from './OfferIdeas'
import { useState } from 'react'
import { businessDateTimeText } from '../utils/serverClock'
import AddNewHappyHourScreen from './AddNewHappyHourScreen'
import {
  PromotionPage,
  PromotionTable,
  api,
  exportRows,
  postMethod,
  usePromotionList,
} from './PromotionShared'

const dateKey = (value) =>
  /^\d{2}-\d{2}-\d{4}$/.test(String(value || ''))
    ? String(value).split('-').reverse().join('')
    : null
const statusText = (row) => {
  if (Number(row.status) !== 1) return 'In-Active'
  const today = dateKey(businessDateTimeText().slice(0, 10))
  const end = dateKey(row.toDate)
  return end && today && end < today ? 'Expired' : 'Active'
}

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
      <PromotionPage
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OfferIdeas />
            <button
              className={tab === 'happyHours' ? 'retail-primary' : 'retail-button'}
              onClick={() => {
                setTab('happyHours')
                setSearch('')
                setStatus('')
              }}
            >
              Happy Hours
            </button>
            <button
              className={tab === 'groupWise' ? 'retail-primary' : 'retail-button'}
              onClick={() => {
                setTab('groupWise')
                setSearch('')
                setStatus('')
              }}
            >
              Group-wise Happy Hours
            </button>
          </div>
        }
        title="Happy Hour"
        addLabel="Create New"
        description="Create or manage Happy Hour offers"
        searchPlaceholder={
          tab === 'happyHours'
            ? 'Search by Happy Hour Name'
            : 'Search by Group Wise Happy Hour Name'
        }
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        loading={list.loading}
        pagination={list.pagination}
        page={list.page}
        load={list.load}
        onAdd={() => setForm({ data: null, type: tab })}
        onExport={(format) =>
          exportRows('happy-hours.csv', list.rows, format, 'Happy Hours')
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
            { label: 'HH Name', key: 'happyHourName' },
            ...(tab === 'happyHours'
              ? [{ label: 'Discount %', key: 'discountPercentage' }]
              : []),
            {
              label: 'From & To Date',
              render: (r) => `${r.fromDate || '—'} – ${r.toDate || '—'}`,
            },
            { label: 'Expires On', key: 'toDate' },
            {
              label: 'Status',
              render: statusText,
            },
          ]}
        />
      </PromotionPage>
    </section>
  )
}
