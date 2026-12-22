import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewSalesManModal from '../components/AddNewSalesManModal'

export default function SalesManScreen() {
  return (
    <MasterList
      title="Sales Man"
      plural="Sales Men"
      list={api.zenxposGetSalesMans}
      detail={api.zenxposGetSalesManById}
      collection="salesMans"
      columns={[
        ['smCode', 'Sales Man Code'],
        ['smName', 'Sales Man Name'],
        ['commissionPercent', 'Commission %'],
        ['teamName', 'Team'],
      ]}
      Editor={AddNewSalesManModal}
      lookup={{ url: api.zenxposGetTeams, key: 'teams', label: 'teamName' }}
      filter={{ key: 'teamId', label: 'Team', searchable: true }}
    />
  )
}
