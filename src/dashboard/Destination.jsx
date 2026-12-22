import './Destinations.css'
import { Link } from 'react-router-dom'
import { Catalog } from './Catalog'
import { DayClose } from './DayClose'
import { Payments, Expenses } from './Daily'
import { Billing } from './Billing'
const screens = {
  BillingScreen: Billing,
  DayCloseScreen: DayClose,
  ProductScreen: Catalog,
  CustomerScreen: Catalog,
  ExpenseScreen: Expenses,
  ExpensesHeadScreen: Catalog,
  PaymentCollectionScreen: Payments,
}
export default function Destination({ page, pages }) {
  const Screen = screens[page.name]
  if (Screen === DayClose) return <DayClose />
  return (
    <section className="pos-page retail-panel">
      <div className="flex items-center justify-between gap-3">
        <h2>{page.label}</h2>
        <Link className="link" to="/dashboard">
          Dashboard
        </Link>
      </div>
      <Screen name={page.name} pages={pages} />
    </section>
  )
}
