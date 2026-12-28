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
  serialColumn,
  dateColumn,
  statusColumn,
  formatDate,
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
      if (!r?.success) throw Error(r?.message || 'Could not open this offer')
      setForm({ data: r.data, type: tab })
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
  const columns = [
    serialColumn(list),
    { label: 'HH Name', key: 'happyHourName' },
    ...(tab === 'happyHours'
      ? [{ label: 'Discount %', key: 'discountPercentage' }]
      : []),
    {
      label: 'From & To Date',
      render: (r) => formatDate(r.fromDate) + ' – ' + formatDate(r.toDate),
    },
    dateColumn('Expires On'),
    statusColumn(statusText),
  ]
  const switchTab = (next) => {
    setTab(next)
    setSearch('')
    setStatus('')
  }
  return (
    <PromotionPage
      {...list}
      actions={<OfferIdeas />}
      tabs={
        <div className="promotion-segments">
          {[
            ['happyHours', 'Happy Hours'],
            ['groupWise', 'Group-wise Happy Hours'],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-pressed={tab === id}
              onClick={() => switchTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      }
      title="Happy Hour"
      addLabel="Create New"
      description="Discounts that run only during selected hours"
      searchPlaceholder={
        tab === 'happyHours'
          ? 'Search by Happy Hour Name'
          : 'Search by Group Wise Happy Hour Name'
      }
      search={search}
      setSearch={setSearch}
      status={status}
      setStatus={setStatus}
      onAdd={() => setForm({ data: null, type: tab })}
      onExport={(format) =>
        exportRows('happy-hours', list.rows, columns, format, 'Happy Hours')
      }
    >
      <PromotionTable rows={list.rows} onEdit={edit} columns={columns} />
    </PromotionPage>
  )
}
