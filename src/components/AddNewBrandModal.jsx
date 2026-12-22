import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['brandCode', 'Brand Code', 'code'],
  ['brandName', 'Brand Name', 'name'],
]
export default function AddNewBrandModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Brand"
      fields={fields}
      add={api.zenxposAddBrand}
      update={api.zenxposUpdateBrand}
    />
  )
}
