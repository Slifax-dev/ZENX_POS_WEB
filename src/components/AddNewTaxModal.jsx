import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['taxCode', 'Tax Code', 'digits'],
  ['taxName', 'Tax Name', 'tax'],
  ['taxPercent', 'GST %', 'gstPercent', { numeric: true }],
]
export default function AddNewTaxModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Tax"
      fields={fields}
      add={api.zenxposAddTax}
      update={api.zenxposUpdateTax}
    />
  )
}
