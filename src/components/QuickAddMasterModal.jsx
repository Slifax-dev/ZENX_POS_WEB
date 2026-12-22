import { useRef, useEffect, useState } from 'react'
import { masters, selectMaster } from './productMasters'
export default function QuickAddMasterModal({
  field,
  categoryId,
  onClose,
  onCreated,
}) {
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    ref.current.showModal()
  }, [])
  const tax = field === 'taxId'
  const nameOnly = field === 'sizeId' || field === 'colourId'
  const label = masters[field][0]
  async function submit(e) {
    e.preventDefault()
    const { code, name, percent } = Object.fromEntries(
      new FormData(e.currentTarget)
    )
    if (!/[A-Za-z]/.test(name)) return setError('Name must include a letter.')
    setBusy(true)
    try {
      onCreated(
        await selectMaster(
          field,
          { name, percent },
          categoryId,
          nameOnly ? name.replace(/[^a-z0-9]/gi, '') : code.trim()
        )
      )
    } catch (e) {
      setError(e.response?.data?.message || e.message)
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      onCancel={(e) => (busy ? e.preventDefault() : onClose())}
      className="product-modal small"
      aria-label={'Add ' + label}
    >
      <h3>Add {label}</h3>
      <form onSubmit={submit} className="flex-col items-stretch!">
        {!nameOnly && (
          <label>
            {label} Code
            <input
              name="code"
              required
              maxLength={40}
              pattern={tax ? '[0-9]+' : '[a-zA-Z0-9]+'}
            />
          </label>
        )}
        <label>
          {label} Name
          <input
            name="name"
            required
            maxLength={40}
            pattern={tax ? '[a-zA-Z0-9 %]+' : '[a-zA-Z0-9 ]+'}
          />
        </label>
        {tax && (
          <label>
            GST Percentage
            <input
              name="percent"
              required
              type="number"
              min="0"
              max="100"
              step="1"
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="tools justify-end">
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </dialog>
  )
}
