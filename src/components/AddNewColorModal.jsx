import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['colourCode', 'Colour Code', 'code'],
  ['colourName', 'Colour Name', 'name'],
]
export default function AddNewColorModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Colour"
      fields={fields}
      add={api.zenxposAddColour}
      update={api.zenxposUpdateColour}
    />
  )
}
