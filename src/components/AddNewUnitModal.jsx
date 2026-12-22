import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['unitTypeCode', 'Unit Code', 'code'],
  ['unitTypeName', 'Unit Name', 'name'],
]
export default function AddNewUnitModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Unit"
      fields={fields}
      add={api.zenxposAddUnitType}
      update={api.zenxposUpdateUnitType}
    />
  )
}
