import { useState } from 'react'
import {
  Phone,
  Mail,
  CircleHelp,
  MessageSquareText,
  ChevronDown,
  LockKeyhole,
  LockKeyholeOpen,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react'

const CONTACTS = [
  {
    label: 'Support line 1',
    value: '+91 9876543210',
    icon: 'phone',
    type: 'tel',
  },
  {
    label: 'Support line 2',
    value: '+91 9876543210',
    icon: 'phone',
    type: 'tel',
  },
  {
    label: 'Email',
    value: 'support@zenxpos.com',
    icon: 'email-outline',
    type: 'mailto',
  },
]

const FAQS = [
  {
    q: 'How do I raise a support request?',
    a: 'Open "Raise a request" from the left menu, fill in the title, priority, category and description, then tap Submit request.',
  },
  {
    q: 'What do the priorities mean?',
    a: 'P1 is for critical issues that stop billing, P2 is for warnings or UI problems, and P3 is for general questions.',
  },
  {
    q: 'How soon will I get a response?',
    a: 'Critical requests are handled first. You can also call or email us from the "Contact us" section.',
  },
  {
    q: 'Payment failed but the amount was deducted. What now?',
    a: 'Raise a P1 request with category Payment and add the bill number and transaction details in the description.',
  },
]

const MENU = [
  {
    key: 'contact',
    icon: 'phone-in-talk-outline',
    title: 'Contact us',
    subtitle: 'Call or email us',
  },
  {
    key: 'faq',
    icon: 'help-circle-outline',
    title: 'Help & FAQs',
    subtitle: 'Quick answers',
  },
  {
    key: 'request',
    icon: 'message-text-outline',
    title: 'Raise a request',
    subtitle: 'Report an issue',
  },
]

const PANEL_INFO = {
  contact: {
    icon: 'phone-in-talk-outline',
    title: 'Contact us',
    subtitle: 'Tap Call or Email to reach our support team.',
  },
  faq: {
    icon: 'help-circle-outline',
    title: 'Help & FAQs',
    subtitle: 'Find quick answers to common questions.',
  },
  request: {
    icon: 'message-text-outline',
    title: 'Raise a request',
    subtitle: 'Tell us what went wrong and we will look into it.',
  },
}

const menuIcons = {
  contact: Phone,
  faq: CircleHelp,
  request: MessageSquareText,
}

export function Support({ feedback }) {
  const [tab, setTab] = useState('contact')
  const [faq, setFaq] = useState(0)
  const info = PANEL_INFO[tab]
  return (
    <div className="grid gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
      <div className="flex gap-1 md:flex-col md:gap-2 md:border-r md:border-[var(--border-color)] md:pr-4">
        {MENU.map((item) => {
          const Icon = menuIcons[item.key]
          return (
            <button
              type="button"
              key={item.key}
              aria-pressed={tab === item.key}
              className="flex flex-1 flex-col items-center gap-2 rounded-xl px-2 py-3 text-xs hover:bg-[var(--table-hover)] aria-pressed:bg-[var(--blue)] aria-pressed:text-white md:flex-none md:flex-row md:px-3 md:text-left md:text-sm"
              onClick={() => setTab(item.key)}
            >
              <Icon size={18} />
              <span>
                <b>{item.title}</b>
                <span className="hidden text-xs opacity-85 md:block">
                  {item.subtitle}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <section className="min-w-0 space-y-3 md:min-h-80">
        <div className="mb-5">
          <h3 className="text-lg font-bold">{info.title}</h3>
          <p className="mt-1 opacity-75">{info.subtitle}</p>
        </div>
        {tab === 'contact' &&
          CONTACTS.map((item) => {
            const call = item.type === 'tel'
            const Icon = call ? Phone : Mail
            return (
              <a
                key={item.label}
                href={item.type + ':' + item.value.replaceAll(' ', '')}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--input-bg)] p-4 hover:bg-[var(--card-hover)]"
              >
                <Icon size={19} />
                <span className="min-w-0 break-words">
                  <span className="block text-xs opacity-75">{item.label}</span>
                  <b>{item.value}</b>
                </span>
                <span className="ml-auto rounded-lg bg-[var(--blue)] px-3 py-2 text-xs font-semibold text-white">
                  {call ? 'Call' : 'Email'}
                </span>
              </a>
            )
          })}
        {tab === 'faq' &&
          FAQS.map(({ q, a }, index) => (
            <div
              key={q}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--input-bg)]"
            >
              <button
                type="button"
                aria-expanded={faq === index}
                className="flex w-full items-center justify-between gap-2 p-4 text-left font-semibold"
                onClick={() => setFaq(faq === index ? -1 : index)}
              >
                {q}
                <ChevronDown
                  size={16}
                  className={'shrink-0 ' + (faq === index ? 'rotate-180' : '')}
                />
              </button>
              {faq === index && (
                <p className="px-4 pb-4 leading-relaxed opacity-80">{a}</p>
              )}
            </div>
          ))}
        <fieldset
          className="min-w-0 space-y-4"
          hidden={tab !== 'request'}
          disabled={tab !== 'request'}
        >
          <div className="grid gap-3 sm:grid-cols-[2fr_3fr]">
            <label>
              Contact number
              <input
                className="mt-2"
                type="tel"
                name="contactNumber"
                placeholder="Enter contact number"
              />
            </label>
            <label>
              Issue title *
              <input
                className="mt-2"
                required
                minLength={3}
                name="title"
                placeholder="Example: Payment could not be completed"
              />
            </label>
          </div>
          <input type="hidden" name="priority" value="P3" />
          <input type="hidden" name="category" value="other" />
          <label className="block">
            Description *
            <textarea
              name="description"
              required
              minLength={5}
              rows={4}
              className="mt-2 w-full rounded-lg border p-3"
              placeholder="Describe the issue in detail"
            />
          </label>
          {feedback && <p role="status">{feedback}</p>}
          <div className="ml-auto sm:w-48">
            <button className="primary">Submit request</button>
          </div>
        </fieldset>
      </section>
    </div>
  )
}

export function PasswordFields() {
  const [visible, setVisible] = useState({})
  return (
    <>
      {[
        ['oldPassword', 'Old Password'],
        ['newPassword', 'New Password'],
        ['confirmPassword', 'Confirm Password'],
      ].map(([name, label]) => {
        const Icon = visible[name] ? EyeOff : Eye
        const Lock = name === 'newPassword' ? LockKeyholeOpen : LockKeyhole
        return (
          <div key={name}>
            <label htmlFor={name} className="font-semibold">
              {label}
            </label>
            <div className="relative mt-2">
              <Lock className="absolute left-3 top-3.5 opacity-65" size={17} />
              <input
                id={name}
                name={name}
                type={visible[name] ? 'text' : 'password'}
                required
                placeholder={'Enter ' + label}
                style={{ paddingInline: '42px' }}
                autoComplete={
                  name === 'oldPassword' ? 'current-password' : 'new-password'
                }
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 px-3"
                aria-label={(visible[name] ? 'Hide ' : 'Show ') + label}
                onClick={() =>
                  setVisible({ ...visible, [name]: !visible[name] })
                }
              >
                <Icon size={18} />
              </button>
            </div>
          </div>
        )
      })}
      <button className="primary flex items-center justify-center gap-2">
        <Check size={17} />
        Submit
      </button>
    </>
  )
}
