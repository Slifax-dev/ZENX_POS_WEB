import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['sizeCode', 'Size Code', 'code'],
  ['sizeName', 'Size Name', 'name'],
]
export default function AddNewSizeModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Size"
      fields={fields}
      add={api.zenxposAddSize}
      update={api.zenxposUpdateSize}
    />
  )
}
