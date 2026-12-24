import { lazy, Suspense } from 'react'
import { moduleNames } from '../modules/routes'
import BrandScreen from '../screens/BrandScreen'
import UnitScreen from '../screens/UnitScreen'
import SizeScreen from '../screens/SizeScreen'
import ColorScreen from '../screens/ColorScreen'
import TeamScreen from '../screens/TeamScreen'
import SalesManScreen from '../screens/SalesManScreen'
import TaxScreen from '../screens/TaxScreen'
import PaymentModeScreen from '../screens/PaymentModeScreen'
import RoleMasterScreen from '../screens/RoleMasterScreen'
import ExpensesHeadScreen from '../screens/ExpensesHeadScreen'
import CustomerScreen from '../screens/CustomerScreen'
import UserScreen from '../screens/UserScreen'
import RoleAccessScreen from '../screens/RoleAccessScreen'
import SubCategoryScreen from '../screens/SubCategoryScreen'
import CategoryScreen from '../screens/CategoryScreen'
import './Destinations.css'
import { Link } from 'react-router-dom'
import ProductScreen from '../screens/ProductScreen'
import { DayClose } from './DayClose'
import { Expenses } from './Expenses'
import { Billing } from './Billing'
import CouponScreen from '../screens/CouponScreen'
import BillBusterScreen from '../screens/BillBusterScreen'
import HappyHourScreen from '../screens/HappyHourScreen'
import WiseDiscount from '../screens/WiseDiscount'
const Module = lazy(() => import('../modules/Module'))
const masters = {
  BrandScreen,
  UnitScreen,
  SizeScreen,
  ColorScreen,
  TeamScreen,
  SalesManScreen,
  TaxScreen,
  PaymentModeScreen,
  RoleMasterScreen,
  ExpensesHeadScreen,
  CustomerScreen,
  UserScreen,
  RoleAccessScreen,
}
const screens = {
  TableLayoutScreen: lazy(() => import('./TableLayout')),
  GroupWiseDiscountScreen: WiseDiscount,
  ItemWiseDiscountScreen: WiseDiscount,
  PurchaseWiseSchemesScreen: WiseDiscount,
  BillingScreen: Billing,
  DayCloseScreen: DayClose,
  ExpenseScreen: Expenses,
  CouponScreen,
  BillBusterScreen,
  HappyHourScreen,
}
export default function Destination({
  page,
  pages,
  open,
  purchaseLocked,
  plan,
  showDrawer,
  onAccessChange,
}) {
  if (moduleNames.includes(page.name))
    return (
      <Suspense fallback={<p>Loading…</p>}>
        <Module
          page={page}
          pages={pages}
          open={open}
          plan={plan}
          showDrawer={showDrawer}
        />
      </Suspense>
    )
  if (page.name === 'ProductScreen')
    return <ProductScreen purchaseLocked={purchaseLocked} />
  if (page.name === 'SubCategoryScreen') return <SubCategoryScreen />
  if (page.name === 'CategoryScreen') return <CategoryScreen />
  const Master = masters[page.name]
  if (Master) return <Master open={open} onAccessChange={onAccessChange} />
  const Screen = screens[page.name]
  const isPromotionScreen = [
    'CouponScreen',
    'BillBusterScreen',
    'HappyHourScreen',
    'GroupWiseDiscountScreen',
    'ItemWiseDiscountScreen',
    'PurchaseWiseSchemesScreen',
  ].includes(page.name)
  if (Screen === Billing)
    return (
      <section className="pos-page billing-page p-0! gap-1.5! [&_[data-action=void]]:text-(--module-danger) [&_[data-action=clear]]:text-(--module-danger) [&_[data-action=cancel]]:text-(--module-danger)">
        <Billing pages={pages} />
      </section>
    )
  if (Screen === DayClose) return <DayClose />
  if (page.name === 'ExpenseScreen')
    return (
      <section className="pos-page retail-panel expense-entry-page">
        <Screen name={page.name} pages={pages} />
      </section>
    )
  return (
    <section className="pos-page retail-panel">
      {!isPromotionScreen && (
        <div className="flex items-center justify-between gap-3">
          <h2>{page.label}</h2>
          <Link className="link" to="/dashboard">
            Dashboard
          </Link>
        </div>
      )}
      <Screen name={page.name} pages={pages} />
    </section>
  )
}

