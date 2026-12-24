import { useState } from 'react'
import { History, Search, X } from 'lucide-react'
import { useData, result } from './operations'
import { Status } from './Tables'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'

export function SuspendedList({ close, perform, reset }) {
  const [text, setText] = useState('')
  const [selected, setSelected] = useState(null)
  const query = useData(api.zenxposGetSuspendedItems, { searchStr: text.trim() })
  const rows = Array.isArray(query.data) ? query.data : []
  const current = rows.find(row => row.suspendedNumber === selected)
  function recall() {
    if (!current) return
    perform(async () => {
      await result(postMethod(api.zenxposResumeSuspendedBill, { suspendedNumber: current.suspendedNumber }))
      reset()
      close()
    })
  }
  return (
    <>
      <label className="recall-search">
        <Search size={17} />
        <input name="searchStr" value={text} type="search" placeholder="Search by name, number or mobile"
          onChange={event => { setText(event.target.value); setSelected(null) }} />
      </label>
      <Status query={query} />
      <div className="billing-table-scroll">
        <table>
          <thead><tr><th>S.No</th><th>Suspended ID</th><th>Customer Name</th><th>Mobile</th></tr></thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.suspendedNumber} aria-selected={row === current}
                onClick={() => setSelected(row.suspendedNumber)}>
                <td><label><input type="radio" name="suspended" checked={row === current}
                  onChange={() => setSelected(row.suspendedNumber)} />{i + 1}</label></td>
                <td>{row.suspendedNumber}</td><td>{row.customerName}</td><td>{row.customerMobile}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!query.loading && !query.error && !rows.length && <p>No suspended items found.</p>}
      </div>
      <div className="billing-actions">
        <button type="button" onClick={close}><X size={16} />Cancel</button>
        <button className="primary" disabled={!current} onClick={recall}><History size={16} />Recall</button>
      </div>
    </>
  )
}
