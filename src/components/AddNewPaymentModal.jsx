import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['paymentMode', 'Payment Mode', 'letters'],
  [
    'allowChange',
    'Allow Change',
    'select',
    {
      numeric: true,
      options: [
        [1, 'Yes'],
        [0, 'No'],
      ],
    },
  ],
]
export default function AddNewPaymentModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Payment Mode"
      fields={fields}
      add={api.zenxposAddPaymentMode}
      update={api.zenxposUpdatePaymentMode}
    />
  )
}
