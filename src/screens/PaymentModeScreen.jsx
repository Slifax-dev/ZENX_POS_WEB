import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewPaymentModal from '../components/AddNewPaymentModal'

export default function PaymentModeScreen() {
  return (
    <MasterList
      title="Payment Mode"
      plural="Payment Modes"
      list={api.zenxposGetPaymentModes}
      detail={api.zenxposGetPaymentModeById}
      collection="paymentModes"
      columns={[
        ['paymentMode', 'Payment Mode'],
        [
          'allowChange',
          'Allow Change',
          (v) => (Number(v) === 1 ? 'Yes' : 'No'),
        ],
      ]}
      Editor={AddNewPaymentModal}
    />
  )
}
