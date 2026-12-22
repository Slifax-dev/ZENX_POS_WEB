import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewUnitModal from '../components/AddNewUnitModal'

export default function UnitScreen() {
  return (
    <MasterList
      title="Unit"
      plural="Units"
      list={api.zenxposGetUnitTypes}
      detail={api.zenxposGetUnitTypeById}
      collection="unitTypes"
      columns={[
        ['unitTypeCode', 'Unit Code'],
        ['unitTypeName', 'Unit Name'],
      ]}
      Editor={AddNewUnitModal}
    />
  )
}
