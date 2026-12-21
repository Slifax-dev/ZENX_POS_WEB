import { iconUrl } from './icons'
import { Link } from 'react-router-dom'
const actions = [
  ['Sales/Billing', 'DashboardBillingIcon', 'Sales/Billing'],
  ['Day Close', 'FillDayIcon', 'Day Close'],
  ['Products', 'FillProductIcon', 'Products'],
  ['Customer', 'DashboardCustomerIcon', 'Add Customers'],
  ['Payment Collection', 'FillPaymentCollectionIcon', 'Payment Collection'],
  ['Expenses Entry', 'AddExpensesIcon', 'Add Expenses'],
]

export default function Shortcuts({ pages, canSee }) {
  if (
    !canSee &&
    !actions.some(([label]) =>
      pages.some(
        (p) =>
          p.label === (label === 'Expenses Entry' ? 'Expenses Heads' : label)
      )
    )
  )
    return <p>No actions available.</p>
  return (
    <section className="quick-links text-[color:var(--text-color)]">
      <h2 className="sr-only">Quick actions</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {actions.map(([label, icon, title]) => {
          if (!canSee && label === 'Expenses Entry') label = 'Expenses Heads'
          const page = pages.find((p) => p.label === label)
          if (!canSee && !page) return null
          const style =
            'flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--input-bg)] transition-colors p-2 text-center text-xs font-semibold'
          const content = (
            <>
              <img
                className="size-5 shrink-0 object-contain brightness-0 invert"
                alt=""
                src={iconUrl(icon)}
              />
              {canSee ? title : label}
            </>
          )
          return page ? (
            <Link
              key={label}
              to={page.path}
              className={
                style +
                (label === 'Sales/Billing'
                  ? ' retail-active'
                  : ' hover:bg-[var(--table-hover)]')
              }
            >
              {content}
            </Link>
          ) : (
            <button
              key={label}
              className={style + ' opacity-60 cursor-not-allowed'}
              disabled
            >
              {content}
            </button>
          )
        })}
      </div>
    </section>
  )
}
