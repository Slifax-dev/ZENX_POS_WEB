import { useEffect, useRef, useState } from 'react'
import { Tag, Shapes, Check, X, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { postMethod } from '../api/axiosInstance'
import { result } from '../dashboard/operations'

const rules = {
  code: [
    /^(?=.*[A-Za-z])[A-Za-z0-9]+$/,
    /[^A-Za-z0-9]/g,
    'Use letters and numbers with at least one letter.',
  ],
  name: [
    /^(?=.*[A-Za-z])[A-Za-z0-9 ]+$/,
    /[^A-Za-z0-9 ]/g,
    'Include a letter. Only letters, numbers and spaces are allowed.',
  ],
  letters: [/^[A-Za-z ]+$/, /[^A-Za-z ]/g, 'Use letters and spaces only.'],
  digits: [/^\d+$/, /\D/g, 'Use numbers only.'],
  tax: [
    /^(?=.*[A-Za-z])[A-Za-z0-9 %]+$/,
    /[^A-Za-z0-9 %]/g,
    'Enter a tax name with at least one letter.',
  ],
  mobile: [
    /^[6-9]\d{9}$/,
    /\D/g,
    'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.',
  ],
  percent: [/^\d+(\.\d+)?$/, /[^0-9.]/g, 'Enter a percentage from 0 to 100.'],
  gstPercent: [/^\d+$/, /\D/g, 'Enter a whole percentage from 0 to 100.'],
}
function errorText(error) {
  const data = error.response?.data
  const reason = data?.errors ?? data?.message ?? error.message
  return typeof reason === 'object'
    ? Object.values(reason).flat().join(' ')
    : reason
}

export default function MasterEditor({
  title,
  editData,
  onClose,
  onSuccess,
  add,
  update,
  fields,
  choices = [],
  validate,
  prepare,
  fullPage = false,
}) {
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const [show, setShow] = useState(false)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  async function save(e) {
    e.preventDefault()
    if (busy) return
    const data = Object.fromEntries(new FormData(e.currentTarget))
    data.status = Number(data.status)
    const invalid = {}
    for (const [key, label, kind, config = {}] of fields) {
      const value = kind === 'password' ? data[key] : data[key].trim()
      const rule = rules[kind]
      if (!value && !config.optional)
        invalid[key] = 'Please enter ' + label.toLowerCase()
      else if (
        value &&
        rule &&
        (!rule[0].test(value) ||
          (['percent', 'gstPercent'].includes(kind) && Number(value) > 100))
      )
        invalid[key] = rule[2]
      data[key] = config.numeric ? (value === '' ? null : Number(value)) : value
    }
    Object.assign(invalid, validate?.(data, !!editData))
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setBusy(true)
    try {
      const payload = prepare ? prepare(data, editData) : data
      if (editData) payload.id = editData.id
      await result(postMethod(editData ? update : add, payload))
      toast.success(title + (editData ? ' updated' : ' added'))
      onSuccess()
    } catch (error) {
      setErrors({ server: errorText(error) })
      setBusy(false)
    }
  }
  function field([key, label, kind, config = {}]) {
    const value = editData?.[key] ?? config.initial ?? ''
    const options = config.options || choices
    const common = {
      name: key,
      defaultValue: kind === 'password' ? '' : value,
      'aria-required': !config.optional,
      'aria-invalid': !!errors[key],
      className: 'h-10 w-full min-w-0',
      style: { paddingLeft: 52 },
      onChange: (e) => {
        const rule = rules[kind]
        if (kind === 'dateText') {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 8)
          e.target.value = [
            digits.slice(0, 2),
            digits.slice(2, 4),
            digits.slice(4),
          ]
            .filter(Boolean)
            .join('-')
        }
        if (rule) e.target.value = e.target.value.replace(rule[1], '')
        setErrors({ ...errors, [key]: null, server: null })
      },
    }
    return (
      <div key={key} className="min-w-0">
        <label className="w-full gap-1!">
          <span className="text-sm font-medium">
            {label}{' '}
            {!config.optional && <span className="text-[var(--red)]">*</span>}
          </span>
          <span className="relative flex items-center">
            <span className="pointer-events-none absolute left-0 grid h-full w-11 place-items-center rounded-l-[10px] bg-[image:var(--action)] text-white">
              {kind === 'code' || kind === 'digits' ? (
                <Tag size={17} />
              ) : (
                <Shapes size={17} />
              )}
            </span>
            {kind === 'select' ? (
              <select {...common}>
                <option value="">Select {label}</option>
                {value !== '' &&
                  !options.some(([id]) => String(id) === String(value)) && (
                    <option value={value}>
                      {editData?.[config.display] || value} (Inactive)
                    </option>
                  )}
                {options.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                {...common}
                type={
                  kind === 'password' && !show
                    ? 'password'
                    : kind === 'email'
                    ? 'email'
                    : 'text'
                }
                autoComplete={kind === 'password' ? 'new-password' : 'off'}
                maxLength={kind === 'mobile' ? 10 : config.maxLength}
                placeholder={
                  config.placeholder || 'Enter ' + label.toLowerCase()
                }
              />
            )}
          </span>
        </label>
        {kind === 'password' && (
          <button
            type="button"
            className="mt-1 inline-flex min-h-6! items-center gap-1 p-1! text-xs!"
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff size={14} /> : <Eye size={14} />}
            {show ? 'Hide' : 'Show'} password
          </button>
        )}
        {config.help && (
          <p className="text-xs text-[var(--muted-color)]">{config.help}</p>
        )}
        {errors[key] && (
          <p className="text-xs" role="alert">
            {errors[key]}
          </p>
        )}
      </div>
    )
  }
  const content = (
    <>
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2">
        <h3 id="editor-title">
          {editData ? 'Edit' : 'Create'} {title}
        </h3>
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>
      <form
        onSubmit={save}
        noValidate
        className="flex-col flex-nowrap! items-stretch! gap-2.5!"
      >
        <div
          className={
            'grid gap-2.5 ' +
            (fullPage ? 'sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1')
          }
        >
          {fields.map(field)}
        </div>
        <div
          role="radiogroup"
          aria-label="Status"
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          <span>Status:</span>
          {['Active', 'Inactive'].map((label, i) => (
            <label
              key={label}
              className="inline-flex! min-h-8 cursor-pointer items-center gap-1.5!"
            >
              <input
                type="radio"
                className="size-4 min-h-0! p-0! accent-[var(--blue)]"
                name="status"
                value={1 - i}
                defaultChecked={Number(editData?.status ?? 1) === 1 - i}
              />
              {label}
            </label>
          ))}
        </div>
        {errors.server && <p role="alert">{errors.server}</p>}
        <div className="flex w-full flex-wrap justify-end gap-2 border-t border-[var(--border-color)] pt-3">
          <button
            className="flex items-center gap-2"
            type="button"
            disabled={busy}
            onClick={onClose}
          >
            <X size={16} />
            Cancel
          </button>
          <button
            className="primary inline-flex w-auto items-center gap-2"
            disabled={busy}
          >
            <Check size={16} />
            {busy ? 'Saving…' : editData ? 'Update Changes' : 'Save'}
          </button>
        </div>
      </form>
    </>
  )
  if (fullPage) return <div>{content}</div>
  return (
    <dialog
      ref={dialog}
      aria-labelledby="editor-title"
      onCancel={(e) => (busy ? e.preventDefault() : onClose())}
      className="m-auto w-[min(460px,94vw)] rounded-2xl bg-[var(--dropdown-bg)] p-4 text-[var(--text-color)] shadow-xl backdrop:bg-black/50"
    >
      {content}
    </dialog>
  )
}
