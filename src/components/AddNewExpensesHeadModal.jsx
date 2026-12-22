import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [['expenseHead', 'Expense Head', 'letters']]
export default function AddNewExpensesHeadModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Expense Head"
      fields={fields}
      add={api.zenxposAddExpenseHead}
      update={api.zenxposUpdateExpenseHead}
    />
  )
}
