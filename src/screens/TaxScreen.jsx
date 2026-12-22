import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewTaxModal from '../components/AddNewTaxModal'

export default function TaxScreen() {
  return (
    <MasterList
      title="Tax"
      plural="Tax/GST"
      list={api.zenxposGetTaxes}
      detail={api.zenxposGetTaxById}
      collection="taxes"
      columns={[
        ['taxCode', 'Tax Code'],
        ['taxName', 'Tax Name'],
        ['taxPercent', 'GST %'],
      ]}
      Editor={AddNewTaxModal}
    />
  )
}
