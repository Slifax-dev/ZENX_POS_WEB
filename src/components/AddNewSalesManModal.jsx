import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['smCode', 'Sales Man Code', 'code'],
  ['smName', 'Sales Man Name', 'name'],
  ['commissionPercent', 'Commission %', 'percent', { optional: true }],
  [
    'teamId',
    'Team',
    'select',
    { numeric: true, optional: true, display: 'teamName' },
  ],
]
export default function AddNewSalesManModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Sales Man"
      fields={fields}
      add={api.zenxposAddSalesMan}
      update={api.zenxposUpdateSalesMan}
    />
  )
}
