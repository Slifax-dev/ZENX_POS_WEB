import image from '../assets/aboutUs.png'
import darkLogo from '../assets/loginZenxpos.png'
import lightLogo from '../assets/zenxpos_light_logo.png'
import { iconUrl } from './icons'

const features = [
  { icon: 'PointOfSaleIcon', bg: '#FFF3FA', title: 'Point of Sale & Billing' },
  { icon: 'ProductManagementIcon', bg: '#F6F6F6', title: 'Product Management' },
  {
    icon: 'CustomerManagementIcon',
    bg: '#EFFBED',
    title: 'Customer Management',
  },
  { icon: 'ReportsAndInsertsIcon', bg: '#FFF6F0', title: 'Reports & Insights' },
  { icon: 'MultiBusinessIcon', bg: '#F4F3FF', title: 'Multi-Business Support' },
  {
    icon: 'CloudAccessIcon',
    bg: '#EFF8FF',
    title: 'Cloud Access Anytime, Anywhere',
  },
]

export default function About({ theme }) {
  const logo = theme === 'dark' ? lightLogo : darkLogo
  return (
    <article className="space-y-5">
      <h1 className="flex items-center gap-3 text-2xl font-bold">
        About <img src={logo} className="w-32" alt="ZenxPOS" />
      </h1>
      <div className="retail-panel overflow-hidden">
        <div className="grid items-center gap-6 p-5 sm:p-8 xl:grid-cols-[3fr_2fr]">
          <div className="space-y-4 text-[15px] leading-7">
            <h2 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              One Platform, Multiple Business
              <br />
              <span
                className={theme === 'dark' ? 'text-blue-300' : 'text-blue-700'}
              >
                Smarter Operations
              </span>
            </h2>
            <p>
              ZenXPOS is a cloud-based POS and business management platform
              designed to simplify the way businesses handle their everyday
              operations. From billing and sales to inventory, products,
              customers and reports, everything you need is brought together in
              one simple and powerful platform. Whether you run a textile store,
              retail outlet, supermarket, restaurant, salon or other business,
              ZenXPOS helps you manage your operations efficiently while keeping
              your business connected and organized. With real-time access to
              business information, you can monitor performance, manage
              inventory and make smarter decisions from anywhere.
            </p>
            <p>
              ZenXPOS adapts to the unique needs of different businesses. Manage
              products and sales in textile and retail stores, keep supermarket
              inventory and billing under control, simplify restaurant orders
              and billing, or manage salon services and customer appointments —
              all from one integrated platform. With ZenXPOS, your business
              stays connected wherever you are. Access your sales, inventory,
              customers and reports through a secure cloud-based platform,
              giving you greater control and visibility over your business every
              day.
            </p>
          </div>
          <img
            src={image}
            alt="ZenxPOS"
            className="mx-auto w-full max-w-md object-contain"
          />
        </div>
        <ul className="grid grid-cols-2 gap-y-6 border-t border-[var(--border-color)] px-3 py-6 sm:grid-cols-3 xl:grid-cols-6 xl:divide-x xl:divide-[var(--border-color)]">
          {features.map(({ title, icon, bg }) => (
            <li
              key={title}
              className="flex flex-col items-center gap-3 px-2 text-center text-sm font-medium"
            >
              <span
                className="grid size-12 place-items-center rounded-full"
                style={{ background: bg }}
              >
                <img
                  className="size-6 object-contain"
                  alt=""
                  src={iconUrl(icon)}
                />
              </span>
              <span className="max-w-36 text-balance">{title}</span>
            </li>
          ))}
        </ul>
        <footer className="flex flex-wrap items-center justify-between gap-3 bg-linear-to-r from-blue-500/15 to-transparent px-5 py-4 text-sm font-semibold sm:px-8">
          Built for Business, designed for growth
          <img src={logo} alt="ZenxPOS" className="w-24" />
        </footer>
      </div>
    </article>
  )
}
