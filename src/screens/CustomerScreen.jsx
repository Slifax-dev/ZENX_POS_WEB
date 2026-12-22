import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import CustomerFormScreen from './CustomerFormScreen'
export default function CustomerScreen() {
  return (
    <MasterList
      title="Customer"
      plural="Customers"
      list={api.zenxposGetCustomers}
      detail={api.zenxposGetCustomerById}
      collection="customers"
      columns={[
        ['customerName', 'Customer Name'],
        ['mobile', 'Mobile'],
        [
          'customerType',
          'Type',
          (v) => (Number(v) === 1 ? 'Regular' : 'Whole Sale'),
        ],
        ['discount', 'Discount %'],
      ]}
      filter={{
        key: 'customerType',
        label: 'Type',
        options: [
          [1, 'Regular'],
          [2, 'Whole Sale'],
        ],
      }}
      Editor={CustomerFormScreen}
      fullPage
    />
  )
}
