import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewSizeModal from '../components/AddNewSizeModal'

export default function SizeScreen() {
  return (
    <MasterList
      title="Size"
      plural="Sizes"
      list={api.zenxposGetSizes}
      detail={api.zenxposGetSizeById}
      collection="sizes"
      columns={[
        ['sizeCode', 'Size Code'],
        ['sizeName', 'Size Name'],
      ]}
      Editor={AddNewSizeModal}
    />
  )
}
