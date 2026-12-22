import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewBrandModal from '../components/AddNewBrandModal'

export default function BrandScreen() {
  return (
    <MasterList
      title="Brand"
      plural="Brands"
      list={api.zenxposGetBrands}
      detail={api.zenxposGetBrandById}
      collection="brands"
      columns={[
        ['brandCode', 'Brand Code'],
        ['brandName', 'Brand Name'],
      ]}
      Editor={AddNewBrandModal}
    />
  )
}
