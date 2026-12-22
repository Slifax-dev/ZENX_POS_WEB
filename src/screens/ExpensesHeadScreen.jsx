import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewExpensesHeadModal from '../components/AddNewExpensesHeadModal'

export default function ExpensesHeadScreen() {
  return (
    <MasterList
      title="Expense Head"
      plural="Expenses Heads"
      list={api.zenxposGetExpenseHeads}
      detail={api.zenxposGetExpenseHeadById}
      collection="expenseHeads"
      columns={[['expenseHead', 'Expense Head']]}
      Editor={AddNewExpensesHeadModal}
    />
  )
}
